// Agendador da Análise IA: autoriza a chamada por segredo de servidor e só então avança a fila.

type Env = Record<string, string | undefined>;
export type ResultadoFila = { ok: true; analises: number; passos: number };

/** Tamanho mínimo do segredo (ex.: `openssl rand -hex 32` gera 64 caracteres). */
const TAMANHO_MINIMO = 32;

/**
 * Exige `Authorization: Bearer <IA_PROCESSAR_SECRET>`. `IA_PROCESSAR_SECRET_PREVIOUS` (opcional)
 * continua aceito durante a troca do segredo. Retorna a resposta de recusa ou null se autorizado.
 */
export async function autorizarAgendador(
  request: Request,
  env: Env = process.env,
): Promise<Response | null> {
  const atual = env["IA_PROCESSAR_SECRET"];
  const anterior = env["IA_PROCESSAR_SECRET_PREVIOUS"] || undefined;
  if (!atual || atual.length < TAMANHO_MINIMO || (anterior && anterior.length < TAMANHO_MINIMO)) {
    console.error(
      "[ia/processar] IA_PROCESSAR_SECRET ausente ou curto demais (mínimo 32 caracteres).",
    );
    return new Response("Server configuration error", { status: 500 });
  }

  const token = /^Bearer ([^\s,]+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!token) return new Response("Unauthorized", { status: 401 });

  const { createHash, timingSafeEqual } = await import("node:crypto");
  const digest = (v: string) => createHash("sha256").update(v, "utf8").digest();
  const recebido = digest(token);
  const confereAtual = timingSafeEqual(recebido, digest(atual));
  const confereAnterior = timingSafeEqual(recebido, digest(anterior ?? atual));
  if (!confereAtual && !confereAnterior) return new Response("Unauthorized", { status: 401 });
  return null;
}

/** Avança análises em processamento (idempotente; só filas já criadas), por até ~25 s. */
async function executarFilaPadrao(): Promise<ResultadoFila> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { executarPassoVersao } = await import("@/lib/ia/passo.server");
  const db = supabaseAdmin as unknown as import("@/lib/ia/db.server").Db;
  const { data: analises } = await db
    .from("analises")
    .select("id, versao_atual")
    .eq("status", "processando");
  const fimEm = Date.now() + 25_000;
  let passos = 0;
  for (const a of analises ?? []) {
    const { data: v } = await db
      .from("analise_versoes")
      .select("id")
      .eq("analise_id", a.id)
      .eq("numero", a.versao_atual)
      .maybeSingle();
    if (!v) continue;
    while (Date.now() < fimEm) {
      const r = await executarPassoVersao(db, v.id);
      passos++;
      if (r.fim || r.parado) break;
    }
  }
  return { ok: true, analises: analises?.length ?? 0, passos };
}

export async function tratarProcessar(
  request: Request,
  env: Env = process.env,
  executarFila: () => Promise<ResultadoFila> = executarFilaPadrao,
): Promise<Response> {
  const recusa = await autorizarAgendador(request, env);
  if (recusa) return recusa;
  return Response.json(await executarFila());
}
