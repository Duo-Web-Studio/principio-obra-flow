import { agenteById, type AgenteId } from "./agentes";
import type { Db } from "./db.server";

const PARALELO = 4;
const TRAVADA_MS = 6 * 60 * 1000;

/** Executa as tarefas prontas (dependências concluídas) de uma versão. */
export async function executarPassoVersao(db: Db, versaoId: string) {
  const { executarAgente } = await import("./agentes.server");
  const { data: versao, error } = await db.from("analise_versoes").select("id, analise_id, analises(obra_id)").eq("id", versaoId).single();
  if (error) throw new Error("Versão não encontrada");
  const { data: tarefas } = await db.from("agente_tarefas").select("*").eq("versao_id", versaoId);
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
}
