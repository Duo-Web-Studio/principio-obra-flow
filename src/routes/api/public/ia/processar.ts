import { createFileRoute } from "@tanstack/react-router";

// Chamado pelo agendamento: avança análises em processamento sem depender da página aberta.
// Só avança filas já criadas (idempotente); não aceita parâmetros nem devolve dados.
export const Route = createFileRoute("/api/public/ia/processar")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!request.headers.get("authorization")?.startsWith("Bearer ")) return new Response("Unauthorized", { status: 401 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { executarPassoVersao } = await import("@/lib/ia/passo.server");
        const db = supabaseAdmin as unknown as import("@/lib/ia/db.server").Db;
        const { data: analises } = await db.from("analises").select("id, versao_atual").eq("status", "processando");
        const fimEm = Date.now() + 45_000;
        let passos = 0;
        for (const a of analises ?? []) {
          const { data: v } = await db.from("analise_versoes").select("id").eq("analise_id", a.id).eq("numero", a.versao_atual).maybeSingle();
          if (!v) continue;
          while (Date.now() < fimEm) {
            const r = await executarPassoVersao(db, v.id);
            passos++;
            if (r.fim || r.parado) break;
          }
        }
        return Response.json({ ok: true, analises: analises?.length ?? 0, passos });
      },
    },
  },
});
