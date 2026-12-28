// Material de compra: junta itens do mesmo material escritos de formas diferentes (posições, folhas, trechos)
// num item que se compra. Hoje cobre o aço de armadura, que sai do projeto por posição (N1, N2…) e em metros.

/** Massa nominal por metro (kg/m) das barras e fios de aço para concreto, NBR 7480. */
const MASSA_CA50: Record<string, number> = { "5": 0.154, "6.3": 0.245, "8": 0.395, "10": 0.617, "12.5": 0.963, "16": 1.578, "20": 2.466, "22": 2.984, "25": 3.853, "32": 6.313, "40": 9.865 };
const MASSA_CA60: Record<string, number> = { "4.2": 0.109, "5": 0.154, "6": 0.222, "7": 0.302, "8": 0.395, "9.5": 0.558 };

export type MaterialCompra = {
  nome: string;
  unidade: string;
  quantidade: number;
  /** Conta feita na conversão (ex.: "10,62 m × 0,617 kg/m"), vazio quando não houve conversão. */
  conversao: string;
  /** Total lido de um quadro/resumo de aço (prevalece sobre as posições detalhadas do mesmo material). */
  resumo: boolean;
};

const fmt = (n: number) => String(Math.round(n * 1000) / 1000).replace(".", ",");

const normalizar = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const ehAco = (n: string) => /\baco\b|\bca-?\s?[56]0\b|\b[56]0\s?[ab]\b/.test(n);
const bitolaDe = (n: string) => n.match(/[øφ⌀]\s*(\d+(?:[.,]\d+)?)\s*(?:mm)?/) ?? n.match(/\b(\d+(?:[.,]\d+)?)\s*mm\b/);

/** Total de aço em massa sem bitola (ex.: "Aço 50A — total da folha 07", kg): a classe, ou null se não for isso. */
export function totalAcoSemBitola(nome: string, unidade: string): "CA-50" | "CA-60" | null {
  const n = normalizar(nome);
  const u = unidade.trim().toLowerCase();
  if (!ehAco(n) || bitolaDe(n) || (u !== "kg" && u !== "kgf")) return null;
  return /\bca-?\s?60\b|\b60\s?b\b/.test(n) ? "CA-60" : "CA-50";
}

/** Converte o item para o material que se compra; null quando não é um material que esta regra conhece. */
export function materialDeCompra(nome: string, unidade: string, quantidade: number): MaterialCompra | null {
  const n = normalizar(nome);
  if (!ehAco(n)) return null;
  const b = bitolaDe(n);
  if (!b) return null;
  const bitola = String(Number(b[1]!.replace(",", ".")));
  const ca60 = /\bca-?\s?60\b|\b60\s?b\b/.test(n);
  const massa = (ca60 ? MASSA_CA60 : MASSA_CA50)[bitola];
  if (!massa) return null;
  const classe = ca60 ? "CA-60" : "CA-50";
  const nomeCompra = `Aço ${classe} Ø${bitola.replace(".", ",")} mm`;
  const resumo = /resumo|quadro|total/.test(n);
  const u = unidade.trim().toLowerCase();
  if (u === "kg" || u === "kgf") return { nome: nomeCompra, unidade: "kg", quantidade, conversao: "", resumo };
  if (u === "m") return { nome: nomeCompra, unidade: "kg", quantidade: Math.round(quantidade * massa * 1000) / 1000, conversao: `${fmt(quantidade)} m × ${fmt(massa)} kg/m`, resumo };
  return null;
}

type Item = { nome: string; unidade: string; quantidade: number };

/**
 * Agrupa por material de compra. Quando o mesmo material tem total de quadro/resumo, só os totais de resumo contam
 * e as posições detalhadas ficam de fora (já estão no quadro); `ignorados` lista o que saiu para conferência.
 */
export function agruparParaCompra<T extends Item>(itens: T[]) {
  const grupos = new Map<string, { compra: MaterialCompra; itens: { item: T; compra: MaterialCompra }[] }>();
  const soltos: T[] = [];
  const totais: { item: T; classe: "CA-50" | "CA-60" }[] = [];
  for (const item of itens) {
    const classe = totalAcoSemBitola(item.nome, item.unidade);
    if (classe) {
      totais.push({ item, classe });
      continue;
    }
    const c = materialDeCompra(item.nome, item.unidade, item.quantidade);
    if (!c) {
      soltos.push(item);
      continue;
    }
    const k = `${c.nome}|${c.unidade}`;
    const g = grupos.get(k) ?? { compra: { ...c, quantidade: 0, conversao: "", resumo: false }, itens: [] };
    g.itens.push({ item, compra: c });
    grupos.set(k, g);
  }
  const agrupados = [...grupos.values()].map((g) => {
    const temResumo = g.itens.some((i) => i.compra.resumo);
    const usados = temResumo ? g.itens.filter((i) => i.compra.resumo) : g.itens;
    const ignorados = temResumo ? g.itens.filter((i) => !i.compra.resumo).map((i) => i.item) : [];
    return {
      nome: g.compra.nome,
      unidade: g.compra.unidade,
      quantidade: Math.round(usados.reduce((s, i) => s + i.compra.quantidade, 0) * 1000) / 1000,
      usados: usados.map((i) => ({ item: i.item, quantidade: i.compra.quantidade, conversao: i.compra.conversao })),
      ignorados,
    };
  });
  // Total de folha sem bitola: se o mesmo aço já está detalhado por bitola, é o mesmo aço contado de novo e sai
  // (fica em `ignorados` do primeiro grupo da classe); sem detalhamento, vira um item "bitolas não detalhadas".
  for (const classe of ["CA-50", "CA-60"] as const) {
    const t = totais.filter((x) => x.classe === classe);
    if (!t.length) continue;
    const doGrupo = agrupados.find((g) => g.nome.startsWith(`Aço ${classe} `));
    if (doGrupo) {
      doGrupo.ignorados.push(...t.map((x) => x.item));
      continue;
    }
    agrupados.push({
      nome: `Aço ${classe} — bitolas não detalhadas`,
      unidade: "kg",
      quantidade: Math.round(t.reduce((s, x) => s + x.item.quantidade, 0) * 1000) / 1000,
      usados: t.map((x) => ({ item: x.item, quantidade: x.item.quantidade, conversao: "" })),
      ignorados: [],
    });
  }
  return { agrupados, soltos };
}
