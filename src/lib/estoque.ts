// Planejamento de materiais: previsto (levantamento manual ou análise) x estoque (entradas − saídas − descartes).
// Saída = material utilizado; descarte = perda/quebra: sai do estoque mas não atende a necessidade.
export type Previsto = { material: string; unidade: string; quantidade: number; etapa: string; comprar_ate: string | null };
export type Movimento = { material: string; unidade: string; tipo: string; quantidade: number };
export type LinhaMaterial = {
  chave: string;
  material: string;
  unidade: string;
  previsto: number;
  estoque: number;
  consumido: number;
  /** Perda registrada (tipo 'descarte'). */
  descartado: number;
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
      l = { chave: k, material: material.trim(), unidade: unidade.trim(), previsto: 0, estoque: 0, consumido: 0, descartado: 0, comprar: 0, etapas: [], comprarAte: null, diasParaNecessidade: null, status: "Atendido" };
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
    else if (m.tipo === "descarte") { l.estoque -= q; l.descartado += q; }
    else { l.estoque -= q; l.consumido += q; }
  }
  for (const l of mapa.values()) {
    l.previsto = arred(l.previsto);
    l.estoque = arred(l.estoque);
    l.consumido = arred(l.consumido);
    l.descartado = arred(l.descartado);
    l.comprar = arred(Math.max(0, l.previsto - l.consumido - Math.max(0, l.estoque)));
    l.diasParaNecessidade = l.comprarAte ? diasEntre(hoje, l.comprarAte) : null;
    l.status = l.comprar <= 0 ? "Atendido" : l.diasParaNecessidade !== null && l.diasParaNecessidade <= 7 ? "Crítico" : "Comprar";
  }
  return [...mapa.values()].sort((a, b) => (a.diasParaNecessidade ?? 1e9) - (b.diasParaNecessidade ?? 1e9) || a.material.localeCompare(b.material));
}

const arred = (n: number) => Math.round(n * 100) / 100;

export type LinhaConsumo = {
  chave: string;
  material: string;
  unidade: string;
  previsto: number;
  utilizado: number;
  descartado: number;
  /** utilizado + descartado */
  total: number;
  /** descartado / total, em % (0 se nada gasto) */
  perdaPct: number;
  /** previsto − utilizado (negativo = usou mais que o previsto) */
  saldoPrevisto: number;
};

/** Resumo do que foi usado e descartado (ex.: num serviço), comparado ao levantamento previsto. */
export function resumoConsumo(
  previstos: { material: string; unidade: string; quantidade: number }[],
  movimentos: { material: string; unidade: string; tipo: string; quantidade: number }[],
): LinhaConsumo[] {
  const mapa = new Map<string, LinhaConsumo>();
  const pegar = (material: string, unidade: string) => {
    const k = chaveMaterial(material, unidade);
    let l = mapa.get(k);
    if (!l) {
      l = { chave: k, material: material.trim(), unidade: unidade.trim(), previsto: 0, utilizado: 0, descartado: 0, total: 0, perdaPct: 0, saldoPrevisto: 0 };
      mapa.set(k, l);
    }
    return l;
  };
  for (const p of previstos) pegar(p.material, p.unidade).previsto += Number(p.quantidade) || 0;
  for (const m of movimentos) {
    if (m.tipo === "saida") pegar(m.material, m.unidade).utilizado += Number(m.quantidade) || 0;
    else if (m.tipo === "descarte") pegar(m.material, m.unidade).descartado += Number(m.quantidade) || 0;
  }
  for (const l of mapa.values()) {
    l.previsto = arred(l.previsto);
    l.utilizado = arred(l.utilizado);
    l.descartado = arred(l.descartado);
    l.total = arred(l.utilizado + l.descartado);
    l.perdaPct = l.total ? Math.round((l.descartado / l.total) * 1000) / 10 : 0;
    l.saldoPrevisto = arred(l.previsto - l.utilizado);
  }
  return [...mapa.values()].sort((a, b) => a.material.localeCompare(b.material));
}

/** Status de compra já pedida e ainda não recebida (ao receber, a compra vira entrada no estoque). */
export const STATUS_COMPRA_EM_ANDAMENTO = ["Solicitada", "Aprovada", "Comprada", "Aguardando entrega"] as const;

export type Necessidade = LinhaMaterial & {
  /** Quantidade já pedida em compras em andamento. */
  pedido: number;
  /** O que ainda falta pedir: comprar − pedido (mín. 0). */
  falta: number;
  /** Material sem especificação definida no projeto: não dá para comprar antes de definir. */
  especificacaoPendente: boolean;
};

/** O que a obra ainda precisa pedir: "comprar" do planejamento menos as compras em andamento do mesmo material e unidade. */
export function necessidadesCompra(linhas: LinhaMaterial[], emAndamento: { descricao: string; unidade: string; quantidade: number }[]): Necessidade[] {
  const pedidos = new Map<string, number>();
  for (const i of emAndamento) {
    const k = chaveMaterial(i.descricao, i.unidade);
    pedidos.set(k, (pedidos.get(k) ?? 0) + (Number(i.quantidade) || 0));
  }
  return linhas
    .filter((l) => l.comprar > 0)
    .map((l) => {
      const pedido = arred(pedidos.get(l.chave) ?? 0);
      return { ...l, pedido, falta: arred(Math.max(0, l.comprar - pedido)), especificacaoPendente: /n[aã]o identificad/i.test(l.material) };
    });
}
