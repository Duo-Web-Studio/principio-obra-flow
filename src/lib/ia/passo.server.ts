import { AGENTES, agenteById, type AgenteId } from "./agentes";
import type { Db } from "./db.server";
import type { Database } from "@/integrations/supabase/types";

const PARALELO = 2;
/** Tarefas antigas sem reserva (antes do pulso existir). */
const TRAVADA_MS = 6 * 60 * 1000;
/** Reserva renovada a cada pulso; se a página/servidor parar, a etapa é retomada em ~90 s. */
const LEASE_MS = 90 * 1000;
const PULSO_MS = 30 * 1000;
export const MAX_QUEDAS = 2;

/** Executa as tarefas prontas (dependências concluídas) de uma versão. */
export async function executarPassoVersao(db: Db, versaoId: string) {
  const { executarAgente } = await import("./agentes.server");
  const { data: versao, error } = await db.from("analise_versoes").select("id, analise_id, status, analises(obra_id)").eq("id", versaoId).single();
  if (error) throw new Error("Versão não encontrada");
  // Análise pausada pelo usuário: nada é executado (não consome créditos).
  if (versao.status !== "processando") return { fim: false, parado: true, executadas: [] as string[] };
  const { data: tarefas } = await db.from("agente_tarefas").select("*").eq("versao_id", versaoId);
  const lista = tarefas ?? [];
  // Versão ainda sendo criada (as tarefas entram uma a uma): sem esta espera, um passo nesse intervalo
  // via "nada pendente" e encerrava a versão vazia.
  if (lista.length < AGENTES.length) return { fim: false, executadas: [] as string[] };
  const ok = (s: string) => s === "concluido" || s === "ignorado";
  const status = new Map<string, string>(lista.map((t) => [t.agente, t.status]));
  const saidas: Record<string, unknown> = Object.fromEntries(lista.filter((t) => ok(t.status)).map((t) => [t.agente, t.saida]));

  const agora = Date.now();
  const expirada = (t: (typeof lista)[number]) =>
    t.lease_ate ? Date.parse(t.lease_ate) < agora : !!t.iniciado_em && agora - Date.parse(t.iniciado_em) > TRAVADA_MS;
  const candidatas = lista
    .filter((t) => t.status === "pendente" || (t.status === "executando" && expirada(t)))
    .filter((t) => t.depende_de.every((d) => ok(status.get(d) ?? "")))
    .slice(0, PARALELO);

  // Reserva atômica: só quem consegue marcar a tarefa a executa (página aberta e agendamento nunca rodam a mesma etapa juntos).
  const prontas: typeof lista = [];
  /** Reserva (lease) de cada etapa que esta chamada executa: só quem ainda a detém pode renovar ou gravar o resultado. */
  const reserva = new Map<string, string>();
  for (const t of candidatas) {
    // Etapa que caiu no meio (servidor cortou) volta no máximo MAX_QUEDAS vezes; depois vira erro e a análise pausa,
    // em vez de repetir para sempre gastando créditos.
    const caiu = t.status === "executando";
    if (caiu && (t.tentativas ?? 0) >= MAX_QUEDAS) {
      const { data: r } = await db.from("agente_tarefas")
        .update({ status: "erro", lease_ate: null, erro: "A etapa foi interrompida repetidamente (resposta grande demais ou tempo esgotado). Use 'Tentar novamente' depois de revisar.", finalizado_em: new Date().toISOString() })
        .eq("id", t.id).eq("status", "executando").select("id");
      if (r?.length) {
        await db.from("analise_versoes").update({ status: "pausada" }).eq("id", versao.id).eq("status", "processando");
        await db.from("analises").update({ status: "pausada" }).eq("id", versao.analise_id).eq("status", "processando");
        return { fim: false, parado: true, executadas: [] as string[] };
      }
      continue;
    }
    const inc = !!agenteById(t.agente)?.incremental;
    const primeira = !inc || !t.iniciado_em || t.status === "erro";
    const lease = new Date(agora + LEASE_MS).toISOString();
    let q = db.from("agente_tarefas")
      .update({ status: "executando", lease_ate: lease, ...(primeira ? { iniciado_em: new Date().toISOString(), saida: {} } : {}), erro: null, ...(caiu ? { tentativas: (t.tentativas ?? 0) + 1 } : {}) })
      .eq("id", t.id).eq("status", t.status);
    if (t.status === "executando") q = t.lease_ate ? q.eq("lease_ate", t.lease_ate) : q.is("lease_ate", null);
    const { data: r } = await q.select("id");
    if (r?.length) { prontas.push(t); reserva.set(t.id, lease); }
  }

  await Promise.all(
    prontas.map(async (t) => {
      const ctx = { db, versaoId: versao.id, analiseId: versao.analise_id, obraId: versao.analises!.obra_id, saidas, uso: { tokens: 0 } };
      const inc = !!agenteById(t.agente)?.incremental;
      const primeira = !inc || !t.iniciado_em || t.status === "erro";
      // Pulso renova a própria reserva; se outra chamada a assumiu (ex.: o Mac dormiu e a reserva expirou), esta perde a posse
      // e não grava o resultado por cima do da outra.
      let meuLease = reserva.get(t.id)!;
      let pulsoEmCurso: PromiseLike<unknown> = Promise.resolve();
      const pulso = setInterval(() => {
        const novoLease = new Date(Date.now() + LEASE_MS).toISOString();
        pulsoEmCurso = db.from("agente_tarefas").update({ lease_ate: novoLease }).eq("id", t.id).eq("status", "executando").eq("lease_ate", meuLease).select("id")
          .then(({ data }) => { if (data?.length) meuLease = novoLease; });
      }, PULSO_MS);
      const encerrar = async (patch: Database["public"]["Tables"]["agente_tarefas"]["Update"]) => {
        clearInterval(pulso);
        await pulsoEmCurso;
        const { data } = await db.from("agente_tarefas").update(patch).eq("id", t.id).eq("status", "executando").eq("lease_ate", meuLease).select("id");
        if (!data?.length) console.warn(`[agente ${t.agente}] resultado descartado: a etapa foi assumida por outra execução`);
        return !!data?.length;
      };
      if (primeira) {
        if (t.agente === "integrador") await db.from("modelo_elementos").update({ pavimento_ref: null, ambiente_ref: null }).eq("versao_id", versao.id);
        // Edições manuais da equipe são preservadas: não são apagadas ao refazer o agente.
        const { data: velhos } = await db.from("modelo_elementos").select("id").eq("versao_id", versao.id).eq("agente", t.agente).eq("editado_manual", false);
        const ids = (velhos ?? []).map((e) => e.id);
        for (let i = 0; i < ids.length; i += 200) {
          const b = ids.slice(i, i + 200);
          await db.from("modelo_relacoes").delete().in("origem_id", b);
          await db.from("modelo_relacoes").delete().in("destino_id", b);
          await db.from("analise_revisoes").delete().in("elemento_id", b);
          await db.from("modelo_fontes").delete().in("elemento_id", b);
        }
        await db.from("modelo_elementos").delete().eq("versao_id", versao.id).eq("agente", t.agente).eq("editado_manual", false);
        await db.from("analise_pendencias").delete().eq("versao_id", versao.id).eq("agente", t.agente);
      }
      try {
        const saida = (await executarAgente(t.agente as AgenteId, ctx)) as Record<string, unknown>;
        await reconciliarEditados(db, versao.id, t.agente);
        const ignorado = saida && typeof saida === "object" && saida["ignorado"] === true;
        const continuar = saida && typeof saida === "object" && saida["continuar"] === true;
        const novo = continuar ? "pendente" : ignorado ? "ignorado" : "concluido";
        if (await encerrar({ status: novo, lease_ate: null, saida: JSON.parse(JSON.stringify(saida ?? {})), tokens: (t.tokens ?? 0) + ctx.uso.tokens, ...(continuar ? {} : { finalizado_em: new Date().toISOString() }) })) status.set(t.agente, novo);
      } catch (e) {
        console.error(`[agente ${t.agente}]`, e);
        const msg = e instanceof Error ? e.message : "Falha desconhecida";
        if (await encerrar({ status: "erro", lease_ate: null, erro: msg.slice(0, 500), finalizado_em: new Date().toISOString() })) status.set(t.agente, "erro");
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

/** Quando a IA gera de novo um item que a equipe editou (mesma ref), mantém a edição, descarta o novo e avisa se o valor divergir. */
async function reconciliarEditados(db: Db, versaoId: string, agente: string) {
  const { data: els } = await db.from("modelo_elementos").select("id, ref, nome, quantidade, unidade, editado_manual").eq("versao_id", versaoId).eq("agente", agente);
  const editados = new Map((els ?? []).filter((e) => e.editado_manual && e.ref).map((e) => [e.ref, e]));
  const duplicados = (els ?? []).filter((e) => !e.editado_manual && e.ref && editados.has(e.ref));
  for (const novo of duplicados) {
    const ed = editados.get(novo.ref)!;
    if (novo.quantidade != null && Number(novo.quantidade) !== Number(ed.quantidade ?? NaN)) {
      await db.from("analise_pendencias").insert({
        versao_id: versaoId, agente, tipo: "inconsistencia", severidade: "media",
        titulo: `Nova leitura diverge da edição manual: ${ed.nome}`,
        descricao: `A edição manual (${ed.quantidade ?? "—"} ${ed.unidade}) foi mantida. A nova leitura da IA encontrou ${novo.quantidade} ${novo.unidade}. Confira e ajuste se necessário.`,
      });
    }
    await db.from("modelo_relacoes").delete().or(`origem_id.eq.${novo.id},destino_id.eq.${novo.id}`);
    await db.from("modelo_fontes").delete().eq("elemento_id", novo.id);
    await db.from("modelo_elementos").delete().eq("id", novo.id);
  }
}
