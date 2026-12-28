import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { AGENTES, agentesAfetados, agentesAfetadosPorDisciplinas, type AgenteId } from "./agentes";


/** Cria uma nova versão da análise e sua fila de tarefas. Ao reprocessar, reaproveita os agentes não afetados. */
export const iniciarVersao = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ analiseId: z.string().uuid(), reprocessar: z.array(z.string()).optional(), disciplinas: z.array(z.string()).optional(), motivo: z.string().optional(), documentoId: z.string().uuid().optional(), preservarLeitura: z.boolean().optional() }).parse(d))
  .handler(async ({ data }) => {
    const { dbDoChamador } = await import("./db.server");
    const db = dbDoChamador();
    const { data: an, error } = await db.from("analises").select("id, versao_atual").eq("id", data.analiseId).single();
    if (error) throw new Error("Análise não encontrada");
    const numero = an.versao_atual + 1;
    const { data: versao, error: ev } = await db
      .from("analise_versoes")
      .insert({ analise_id: an.id, numero, motivo: data.motivo ?? (numero === 1 ? "Análise inicial" : "Reprocessamento") })
      .select("id")
      .single();
    if (ev) throw ev;

    let anterior: string | null = null;
    if (numero > 1) {
      const { data: v } = await db.from("analise_versoes").select("id").eq("analise_id", an.id).eq("numero", an.versao_atual).maybeSingle();
      anterior = v?.id ?? null;
    }
    // Documentos adicionados: só os coordenadores das disciplinas recebidas refazem (sem disciplina definida, todos).
    const porDisc = data.disciplinas?.length && !data.disciplinas.includes("nao_classificado") ? agentesAfetadosPorDisciplinas(data.disciplinas) : null;
    const afetados = !anterior ? null : porDisc ?? (data.reprocessar?.length ? agentesAfetados(data.reprocessar as AgenteId[]) : null);
    const mapa = new Map<string, string>();

    for (const a of AGENTES) {
      const reaproveitar = afetados && !afetados.has(a.id) && anterior;
      if (reaproveitar) {
        const { data: t } = await db.from("agente_tarefas").select("status, saida").eq("versao_id", anterior!).eq("agente", a.id).maybeSingle();
        if (t && (t.status === "concluido" || t.status === "ignorado")) {
          await db.from("agente_tarefas").insert({ versao_id: versao.id, agente: a.id, depende_de: a.dependsOn, status: t.status, saida: { ...((t.saida ?? {}) as Record<string, unknown>), reaproveitado: true }, iniciado_em: new Date().toISOString(), finalizado_em: new Date().toISOString() });
          await copiarDoAgente(db, anterior!, versao.id, a.id, false, mapa);
          continue;
        }
      }
      await db.from("agente_tarefas").insert({ versao_id: versao.id, agente: a.id, depende_de: a.dependsOn });
      if (anterior) await copiarDoAgente(db, anterior, versao.id, a.id, true, mapa);
    }
    // Itens adicionados à mão pela equipe seguem para a nova versão.
    if (anterior) await copiarDoAgente(db, anterior, versao.id, "manual", false, mapa);
    // Relações entre itens reaproveitados também seguem (ex.: rede hidráulica de uma disciplina não refeita).
    if (anterior && mapa.size) {
      const { data: rels } = await db.from("modelo_relacoes").select("origem_id, destino_id, tipo").eq("versao_id", anterior);
      const novas = (rels ?? []).filter((r) => mapa.has(r.origem_id) && mapa.has(r.destino_id)).map((r) => ({ versao_id: versao.id, origem_id: mapa.get(r.origem_id)!, destino_id: mapa.get(r.destino_id)!, tipo: r.tipo }));
      for (let i = 0; i < novas.length; i += 500) await db.from("modelo_relacoes").insert(novas.slice(i, i + 500));
    }
    if (data.documentoId) {
      // Nova revisão de um documento: só as páginas novas (já pendentes) são lidas; o resto é reaproveitado.
      await db.from("analise_documentos").update({ consolidado: null }).eq("id", data.documentoId);
    } else if (afetados?.has("leitura") && !data.preservarLeitura) {
      await db.from("analise_paginas").update({ status: "pendente", extracao: {}, tentativas: 0, revisoes: 0, erro: null, iniciado_em: null }).eq("analise_id", an.id);
    }
    if (!data.documentoId && !data.preservarLeitura && (afetados?.has("consolidacao") || afetados?.has("leitura"))) {
      await db.from("analise_documentos").update({ consolidado: null }).eq("analise_id", an.id);
    }
    await db.from("analises").update({ versao_atual: numero, status: "processando" }).eq("id", an.id);
    return { versaoId: versao.id, numero };
  });

async function copiarDoAgente(db: import("./db.server").Db, de: string, para: string, agente: string, soEditados: boolean, mapa: Map<string, string>) {
  let q = db.from("modelo_elementos").select("*, modelo_fontes(*)").eq("versao_id", de).eq("agente", agente);
  if (soEditados) q = q.eq("editado_manual", true);
  const { data: els } = await q;
  for (const e of els ?? []) {
    const { id: velho, created_at: _c, modelo_fontes, ...resto } = e;
    const { data: novo } = await db.from("modelo_elementos").insert({ ...resto, versao_id: para }).select("id").single();
    if (novo) mapa.set(velho, novo.id);
    if (novo && modelo_fontes.length) {
      await db.from("modelo_fontes").insert(modelo_fontes.map(({ id: _f, elemento_id: _e, ...f }) => ({ ...f, elemento_id: novo.id })));
    }
  }
  if (soEditados) return;
  const { data: pend } = await db.from("analise_pendencias").select("*").eq("versao_id", de).eq("agente", agente);
  if (pend?.length) await db.from("analise_pendencias").insert(pend.map(({ id: _i, created_at: _c, ...p }) => ({ ...p, versao_id: para })));
}

/** Orquestrador: executa as tarefas prontas de uma versão. Chamado em passos pelo navegador e pelo agendamento. */
export const executarPasso = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ versaoId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { dbDoChamador } = await import("./db.server");
    const { executarPassoVersao } = await import("./passo.server");
    return executarPassoVersao(dbDoChamador(), data.versaoId);
  });

/** Pausa ou retoma a versão atual. Pausada, nenhuma etapa nova é executada (sem consumo de créditos). */
export const pausarAnalise = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ analiseId: z.string().uuid(), pausar: z.boolean() }).parse(d))
  .handler(async ({ data }) => {
    const { dbDoChamador } = await import("./db.server");
    const db = dbDoChamador();
    const { data: an } = await db.from("analises").select("id, versao_atual").eq("id", data.analiseId).single();
    if (!an) throw new Error("Análise não encontrada");
    const { data: v } = await db.from("analise_versoes").select("id").eq("analise_id", an.id).eq("numero", an.versao_atual).single();
    if (!v) throw new Error("Versão não encontrada");
    const de = data.pausar ? "processando" : "pausada";
    const para = data.pausar ? "pausada" : "processando";
    await db.from("analise_versoes").update({ status: para }).eq("id", v.id).eq("status", de);
    await db.from("analises").update({ status: para }).eq("id", an.id).eq("status", de);
    if (data.pausar) await db.from("agente_tarefas").update({ status: "pendente", lease_ate: null }).eq("versao_id", v.id).eq("status", "executando");
    return { ok: true };
  });

/** Recoloca na fila as páginas que falharam (sem refazer as já validadas). */
export const retentarPaginas = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ analiseId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { dbDoChamador } = await import("./db.server");
    const db = dbDoChamador();
    const { data: an } = await db.from("analises").select("id, versao_atual").eq("id", data.analiseId).single();
    if (!an) throw new Error("Análise não encontrada");
    const { data: v } = await db.from("analise_versoes").select("id, status").eq("analise_id", an.id).eq("numero", an.versao_atual).single();
    if (!v) throw new Error("Versão não encontrada");
    const { data: leit } = await db.from("agente_tarefas").select("id, status").eq("versao_id", v.id).eq("agente", "leitura").maybeSingle();
    if (leit?.status === "concluido") throw new Error("A leitura desta versão já terminou. Use “Nova revisão” para reprocessar.");
    const { data: pags } = await db.from("analise_paginas")
      .update({ status: "pendente", tentativas: 0, erro: null, iniciado_em: null })
      .eq("analise_id", an.id).in("status", ["erro", "lendo", "revisando"]).select("id");
    if (leit && leit.status === "erro") await db.from("agente_tarefas").update({ status: "pendente", erro: null, lease_ate: null }).eq("id", leit.id);
    return { paginas: pags?.length ?? 0 };
  });
