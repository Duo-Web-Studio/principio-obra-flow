// Planejamento de materiais: previsto (da análise/cronograma) x estoque (entradas - saídas).
export type Previsto = { material: string; unidade: string; quantidade: number; etapa: string; comprar_ate: string | null };
export type Movimento = { material: string; unidade: string; tipo: string; quantidade: number };
export type LinhaMaterial = {
  chave: string;
  material: string;
  unidade: string;
  previsto: number;
  estoque: number;
  consumido: number;
  comprar: number;
  etapas: string[];
  comprarAte: string | null;
  diasParaNecessidade: number | null;
  status: "Crítico" | "Comprar" | "Atendido";
};

export const chaveMaterial = (material: string, unidade: string) => `${material.trim().toLowerCase()}|${unidade.trim().toLowerCase()}`;

const diasEntre = (hoje: string, data: string) => Math.round((Date.parse(data) - Date.parse(hoje)) / 86_400_000);

/** Junta previstos e movimentos por material+unidade. Comprar = previsto - consumido - estoque (mín. 0). Crítico = falta comprar e necessidade em até 7 dias. */
export function planejarMateriais(previstos: Previsto[], movimentos: Movimento[], hoje: string): LinhaMaterial[] {
  const mapa = new Map<string, LinhaMaterial>();
  const pegar = (material: string, unidade: string) => {
    const k = chaveMaterial(material, unidade);
    let l = mapa.get(k);
    if (!l) {
      l = { chave: k, material: material.trim(), unidade: unidade.trim(), previsto: 0, estoque: 0, consumido: 0, comprar: 0, etapas: [], comprarAte: null, diasParaNecessidade: null, status: "Atendido" };
      mapa.set(k, l);
    }
    return l;
  };
  for (const p of previstos) {
    const l = pegar(p.material, p.unidade);
    l.previsto += Number(p.quantidade) || 0;
    if (p.etapa && !l.etapas.includes(p.etapa)) l.etapas.push(p.etapa);
    if (p.comprar_ate && (!l.comprarAte || p.comprar_ate < l.comprarAte)) l.comprarAte = p.comprar_ate;
  }
  for (const m of movimentos) {
    const l = pegar(m.material, m.unidade);
    const q = Number(m.quantidade) || 0;
    if (m.tipo === "entrada") l.estoque += q;
    else { l.estoque -= q; l.consumido += q; }
  }
  for (const l of mapa.values()) {
    l.previsto = arred(l.previsto);
    l.estoque = arred(l.estoque);
    l.consumido = arred(l.consumido);
    l.comprar = arred(Math.max(0, l.previsto - l.consumido - Math.max(0, l.estoque)));
    l.diasParaNecessidade = l.comprarAte ? diasEntre(hoje, l.comprarAte) : null;
    l.status = l.comprar <= 0 ? "Atendido" : l.diasParaNecessidade !== null && l.diasParaNecessidade <= 7 ? "Crítico" : "Comprar";
  }
  return [...mapa.values()].sort((a, b) => (a.diasParaNecessidade ?? 1e9) - (b.diasParaNecessidade ?? 1e9) || a.material.localeCompare(b.material));
}

const arred = (n: number) => Math.round(n * 100) / 100;
