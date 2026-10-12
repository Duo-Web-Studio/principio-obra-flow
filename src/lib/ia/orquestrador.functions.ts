import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { AGENTES, agenteById, agentesAfetados, type AgenteId } from "./agentes";

const PARALELO = 4;
const TRAVADA_MS = 6 * 60 * 1000;

/** Cria uma nova versão da análise e sua fila de tarefas. Ao reprocessar, reaproveita os agentes não afetados. */
export const iniciarVersao = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ analiseId: z.string().uuid(), reprocessar: z.array(z.string()).optional(), motivo: z.string().optional(), documentoId: z.string().uuid().optional(), preservarLeitura: z.boolean().optional() }).parse(d))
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
    const afetados = data.reprocessar?.length && anterior ? agentesAfetados(data.reprocessar as AgenteId[]) : null;

    for (const a of AGENTES) {
      const reaproveitar = afetados && !afetados.has(a.id) && anterior;
      if (reaproveitar) {
        const { data: t } = await db.from("agente_tarefas").select("status, saida").eq("versao_id", anterior!).eq("agente", a.id).maybeSingle();
        if (t && (t.status === "concluido" || t.status === "ignorado")) {
          await db.from("agente_tarefas").insert({ versao_id: versao.id, agente: a.id, depende_de: a.dependsOn, status: t.status, saida: t.saida, iniciado_em: new Date().toISOString(), finalizado_em: new Date().toISOString() });
          await copiarDoAgente(db, anterior!, versao.id, a.id);
          continue;
        }
      }
      await db.from("agente_tarefas").insert({ versao_id: versao.id, agente: a.id, depende_de: a.dependsOn });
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

async function copiarDoAgente(db: import("./db.server").Db, de: string, para: string, agente: string) {
  const { data: els } = await db.from("modelo_elementos").select("*, modelo_fontes(*)").eq("versao_id", de).eq("agente", agente);
  for (const e of els ?? []) {
    const { id: _id, created_at: _c, modelo_fontes, ...resto } = e;
    const { data: novo } = await db.from("modelo_elementos").insert({ ...resto, versao_id: para }).select("id").single();
    if (novo && modelo_fontes.length) {
      await db.from("modelo_fontes").insert(modelo_fontes.map(({ id: _f, elemento_id: _e, ...f }) => ({ ...f, elemento_id: novo.id })));
    }
  }
  const { data: pend } = await db.from("analise_pendencias").select("*").eq("versao_id", de).eq("agente", agente);
  if (pend?.length) await db.from("analise_pendencias").insert(pend.map(({ id: _i, created_at: _c, ...p }) => ({ ...p, versao_id: para })));
}

/** Orquestrador: executa as tarefas prontas (dependências concluídas) de uma versão. Chamado em passos pelo navegador. */
export const executarPasso = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ versaoId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { dbDoChamador } = await import("./db.server");
    const { executarAgente } = await import("./agentes.server");
    const db = dbDoChamador();
    const { data: versao, error } = await db.from("analise_versoes").select("id, analise_id, analises(obra_id)").eq("id", data.versaoId).single();
    if (error) throw new Error("Versão não encontrada");
    const { data: tarefas } = await db.from("agente_tarefas").select("*").eq("versao_id", data.versaoId);
    const lista = tarefas ?? [];
    const ok = (s: string) => s === "concluido" || s === "ignorado";
    const status = new Map<string, string>(lista.map((t) => [t.agente, t.status]));
    const saidas: Record<string, unknown> = Object.fromEntries(lista.filter((t) => ok(t.status)).map((t) => [t.agente, t.saida]));

    const agora = Date.now();
    const prontas = lista
      .filter((t) => t.status === "pendente" || (t.status === "executando" && t.iniciado_em && agora - Date.parse(t.iniciado_em) > TRAVADA_MS))
      .filter((t) => t.depende_de.every((d) => ok(status.get(d) ?? "")))
      .slice(0, PARALELO);

    await Promise.all(
      prontas.map(async (t) => {
        const ctx = { db, versaoId: versao.id, analiseId: versao.analise_id, obraId: versao.analises!.obra_id, saidas, uso: { tokens: 0 } };
        const inc = !!agenteById(t.agente)?.incremental;
        const primeira = !inc || !t.iniciado_em || t.status === "erro";
        await db.from("agente_tarefas").update({ status: "executando", ...(primeira ? { iniciado_em: new Date().toISOString(), saida: {} } : {}), erro: null }).eq("id", t.id);
        if (primeira) {
          if (t.agente === "integrador") await db.from("modelo_elementos").update({ pavimento_ref: null, ambiente_ref: null }).eq("versao_id", versao.id);
          const { data: velhos } = await db.from("modelo_elementos").select("id").eq("versao_id", versao.id).eq("agente", t.agente);
          const ids = (velhos ?? []).map((e) => e.id);
          for (let i = 0; i < ids.length; i += 200) {
            const b = ids.slice(i, i + 200);
            await db.from("modelo_relacoes").delete().in("origem_id", b);
            await db.from("modelo_relacoes").delete().in("destino_id", b);
            await db.from("analise_revisoes").delete().in("elemento_id", b);
            await db.from("modelo_fontes").delete().in("elemento_id", b);
          }
          await db.from("modelo_elementos").delete().eq("versao_id", versao.id).eq("agente", t.agente);
          await db.from("analise_pendencias").delete().eq("versao_id", versao.id).eq("agente", t.agente);
        }
        try {
          const saida = (await executarAgente(t.agente as AgenteId, ctx)) as Record<string, unknown>;
          const ignorado = saida && typeof saida === "object" && saida["ignorado"] === true;
          const continuar = saida && typeof saida === "object" && saida["continuar"] === true;
          const novo = continuar ? "pendente" : ignorado ? "ignorado" : "concluido";
          await db.from("agente_tarefas").update({ status: novo, saida: JSON.parse(JSON.stringify(saida ?? {})), tokens: (t.tokens ?? 0) + ctx.uso.tokens, ...(continuar ? {} : { finalizado_em: new Date().toISOString() }) }).eq("id", t.id);
          status.set(t.agente, novo);
        } catch (e) {
          console.error(`[agente ${t.agente}]`, e);
          const msg = e instanceof Error ? e.message : "Falha desconhecida";
          await db.from("agente_tarefas").update({ status: "erro", erro: msg.slice(0, 500), finalizado_em: new Date().toISOString() }).eq("id", t.id);
          status.set(t.agente, "erro");
        }
      }),
    );

    const valores = [...status.values()];
    const fim = valores.every(ok);
    const travado = !fim && !valores.some((s) => s === "pendente" || s === "executando") ;
    if (fim) {
      await db.from("analise_versoes").update({ status: "revisao" }).eq("id", versao.id);
      await db.from("analises").update({ status: "revisao" }).eq("id", versao.analise_id);
    } else if (travado || (valores.some((s) => s === "erro") && prontas.length === 0)) {
      await db.from("analise_versoes").update({ status: "erro" }).eq("id", versao.id);
      await db.from("analises").update({ status: "erro" }).eq("id", versao.analise_id);
    }
    return { fim, parado: !fim && prontas.length === 0, executadas: prontas.map((t) => t.agente) };
  });
