// Planejamento puro da sincronização análise → obra (sem acesso ao banco, testável).

export type CronoServico = { nome: string; inicio: string; fim: string; quantidade: string };
export type CronoEtapa = { nome: string; inicio: string; fim: string; servicos: CronoServico[] };
export type EtapaExistente = { id: string; nome: string; origem_ref: string | null };
export type ServicoExistente = { id: string; etapa_id: string; nome: string; origem_ref: string | null; progresso: number; editado_manual: boolean; quantidade: string };

export const refDe = (...partes: string[]) =>
  partes.map((p) => p.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()).join("|");

/** "312,4 m²" → { num: 312.4, unidade: "m²" } */
export function parseQuantidade(q: string): { num: number | null; unidade: string } {
  const m = q.trim().match(/^([\d.]*\d(?:,\d+)?|\d+(?:\.\d+)?)\s*(.*)$/);
  if (!m) return { num: null, unidade: q.trim() };
  const raw = m[1]!.includes(",") ? m[1]!.replace(/\./g, "").replace(",", ".") : m[1]!;
  const n = Number(raw);
  return { num: Number.isFinite(n) ? n : null, unidade: m[2]!.trim() };
}

export interface PlanoSync {
  etapasCriar: { ref: string; nome: string; inicio: string; fim: string }[];
  etapasAtualizar: { id: string; ref: string; inicio: string; fim: string }[];
  etapasRemover: string[];
  servicosCriar: { etapaRef: string; ref: string; nome: string; inicio: string; fim: string; quantidade: string; ordem: number }[];
  servicosAtualizar: { id: string; etapaRef: string; patch: Record<string, unknown> }[];
  servicosRemover: string[];
  servicosMarcarRemovido: string[];
  resumo: { criados: number; alterados: number; removidos: number; marcados: number };
}

export function planejarSincronizacao(crono: CronoEtapa[], etapas: EtapaExistente[], servicos: ServicoExistente[]): PlanoSync {
  const p: PlanoSync = { etapasCriar: [], etapasAtualizar: [], etapasRemover: [], servicosCriar: [], servicosAtualizar: [], servicosRemover: [], servicosMarcarRemovido: [], resumo: { criados: 0, alterados: 0, removidos: 0, marcados: 0 } };
  const etapaPorRef = new Map(etapas.map((e) => [e.origem_ref ?? refDe(e.nome), e]));
  const etapaRefDoId = new Map(etapas.map((e) => [e.id, e.origem_ref ?? refDe(e.nome)]));
  const servPorRef = new Map(servicos.map((s) => [s.origem_ref ?? refDe(etapaRefDoId.get(s.etapa_id) ?? "", s.nome), s]));
  const vistos = new Set<string>();
  const etapasVistas = new Set<string>();

  for (const e of crono) {
    const eRef = refDe(e.nome);
    etapasVistas.add(eRef);
    const ex = etapaPorRef.get(eRef);
    if (ex) p.etapasAtualizar.push({ id: ex.id, ref: eRef, inicio: e.inicio, fim: e.fim });
    else p.etapasCriar.push({ ref: eRef, nome: e.nome, inicio: e.inicio, fim: e.fim });
    e.servicos.forEach((s, ordem) => {
      const sRef = refDe(e.nome, s.nome);
      vistos.add(sRef);
      const atual = servPorRef.get(sRef);
      if (!atual) {
        p.servicosCriar.push({ etapaRef: eRef, ref: sRef, nome: s.nome, inicio: s.inicio, fim: s.fim, quantidade: s.quantidade, ordem });
        p.resumo.criados++;
        return;
      }
      const patch: Record<string, unknown> = atual.editado_manual
        ? { quantidade: s.quantidade, removido_revisao: false }
        : { nome: s.nome, inicio: s.inicio, fim: s.fim, quantidade: s.quantidade, ordem, removido_revisao: false };
      if (atual.quantidade !== s.quantidade || !atual.editado_manual) p.resumo.alterados += atual.quantidade !== s.quantidade ? 1 : 0;
      p.servicosAtualizar.push({ id: atual.id, etapaRef: eRef, patch });
    });
  }

  const restantesPorEtapa = new Map<string, number>();
  for (const [ref, s] of servPorRef) {
    if (vistos.has(ref)) {
      restantesPorEtapa.set(s.etapa_id, (restantesPorEtapa.get(s.etapa_id) ?? 0) + 1);
      continue;
    }
    if (s.progresso > 0 || s.editado_manual) {
      p.servicosMarcarRemovido.push(s.id);
      p.resumo.marcados++;
      restantesPorEtapa.set(s.etapa_id, (restantesPorEtapa.get(s.etapa_id) ?? 0) + 1);
    } else {
      p.servicosRemover.push(s.id);
      p.resumo.removidos++;
    }
  }
  for (const [ref, e] of etapaPorRef) if (!etapasVistas.has(ref) && !restantesPorEtapa.get(e.id)) p.etapasRemover.push(e.id);
  return p;
}

/** Materiais da análise a inserir na obra: os que alguém já ajustou à mão (mesmo origem_ref) prevalecem e não são recriados. */
export function materiaisNaoEditados<M extends { nome: string; unidade: string; etapa: string }>(materiais: M[], refsEditadas: Iterable<string | null>): M[] {
  const editadas = new Set([...refsEditadas].filter(Boolean));
  return materiais.filter((m) => !editadas.has(refDe(m.etapa, m.nome, m.unidade)));
}
