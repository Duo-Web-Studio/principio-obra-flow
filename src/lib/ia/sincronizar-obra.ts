import { supabase } from "@/integrations/supabase/client";
import { materiaisNaoEditados, parseQuantidade, planejarSincronizacao, refDe, type CronoEtapa } from "./sincronizar-plano";

export type MaterialPrevisto = { nome: string; unidade: string; etapa: string; quantidade_prevista: number; elementos: string[]; comprar_ate?: string | null };

function ok<T>(r: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (r.error) throw new Error(r.error.message);
  return r.data as NonNullable<T>;
}

export function assinaturaPlano(crono: CronoEtapa[], materiais: MaterialPrevisto[]) {
  const s = JSON.stringify([crono, materiais]);
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return `${s.length}:${h}`;
}

/** Atualiza etapas, serviços e materiais da obra a partir da análise, preservando o que foi ajustado na obra. */
export async function sincronizarObra(analiseId: string, obraId: string, versaoId: string, crono: CronoEtapa[], materiais: MaterialPrevisto[]) {
  const etapas = ok(await supabase.from("etapas").select("id, nome, origem_ref").eq("obra_id", obraId).eq("origem_analise_id", analiseId));
  const servicos = etapas.length
    ? ok(await supabase.from("servicos").select("id, etapa_id, nome, origem_ref, progresso, editado_manual, quantidade").in("etapa_id", etapas.map((e) => e.id)))
    : [];
  const plano = planejarSincronizacao(crono, etapas, servicos);

  const idPorRef = new Map<string, string>(plano.etapasAtualizar.map((e) => [e.ref, e.id]));
  for (const e of plano.etapasAtualizar) ok(await supabase.from("etapas").update({ inicio: e.inicio, fim: e.fim, origem_ref: e.ref }).eq("id", e.id));
  const { count } = await supabase.from("etapas").select("id", { count: "exact", head: true }).eq("obra_id", obraId);
  let ordem = count ?? 0;
  for (const e of plano.etapasCriar) {
    const n = ok(await supabase.from("etapas").insert({ obra_id: obraId, nome: e.nome, ordem: ordem++, inicio: e.inicio, fim: e.fim, origem_analise_id: analiseId, origem_ref: e.ref }).select("id").single());
    idPorRef.set(e.ref, n.id);
  }
  for (const s of plano.servicosAtualizar) {
    const q = typeof s.patch["quantidade"] === "string" ? parseQuantidade(s.patch["quantidade"] as string) : null;
    ok(await supabase.from("servicos").update({ ...s.patch, ...(q ? { quantidade_num: q.num, unidade: q.unidade } : {}) }).eq("id", s.id));
  }
  if (plano.servicosCriar.length) {
    ok(await supabase.from("servicos").insert(plano.servicosCriar.map((s) => {
      const q = parseQuantidade(s.quantidade);
      return { etapa_id: idPorRef.get(s.etapaRef)!, nome: s.nome, inicio: s.inicio, fim: s.fim, quantidade: s.quantidade, quantidade_num: q.num, unidade: q.unidade, ordem: s.ordem, origem_analise_id: analiseId, origem_ref: s.ref };
    })));
  }
  if (plano.servicosMarcarRemovido.length) ok(await supabase.from("servicos").update({ removido_revisao: true }).in("id", plano.servicosMarcarRemovido));
  if (plano.servicosRemover.length) ok(await supabase.from("servicos").delete().in("id", plano.servicosRemover));
  if (plano.etapasRemover.length) ok(await supabase.from("etapas").delete().in("id", plano.etapasRemover));

  // Levantamento manual (origem_analise_id nulo) nunca é apagado; o que veio da análise e foi ajustado à mão prevalece.
  ok(await supabase.from("obra_materiais_previstos").delete().eq("obra_id", obraId).eq("origem_analise_id", analiseId));
  const editados = ok(await supabase.from("obra_materiais_previstos").select("origem_ref").eq("obra_id", obraId).eq("editado_manual", true).not("origem_ref", "is", null));
  const novos = materiaisNaoEditados(materiais, editados.map((e) => e.origem_ref));
  if (novos.length) {
    ok(await supabase.from("obra_materiais_previstos").insert(novos.map((m) => ({
      obra_id: obraId, origem_analise_id: analiseId, origem_elemento_id: m.elementos[0] ?? null, material: m.nome, unidade: m.unidade,
      quantidade: m.quantidade_prevista, etapa: m.etapa, etapa_id: idPorRef.get(refDe(m.etapa)) ?? null, comprar_ate: m.comprar_ate ?? null,
      origem_ref: refDe(m.etapa, m.nome, m.unidade),
    }))));
  }
  const resumo = { ...plano.resumo, materiais: materiais.length };
  ok(await supabase.from("obra_sincronizacoes").insert({ obra_id: obraId, analise_id: analiseId, versao_id: versaoId, assinatura: assinaturaPlano(crono, materiais), resumo }));
  ok(await supabase.from("analises").update({ status: "enviada", enviada_obra_em: new Date().toISOString(), vinculada_obra: true }).eq("id", analiseId));
  return resumo;
}

export async function desvincularObra(analiseId: string) {
  ok(await supabase.from("analises").update({ vinculada_obra: false }).eq("id", analiseId));
}

export async function ultimaSincronizacao(analiseId: string) {
  return ok(await supabase.from("obra_sincronizacoes").select("*").eq("analise_id", analiseId).order("created_at", { ascending: false }).limit(1).maybeSingle());
}
