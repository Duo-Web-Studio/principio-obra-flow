import { createFileRoute } from "@tanstack/react-router";

// Chamado pelo agendamento: avança análises em processamento sem depender da página aberta.
// Exige `Authorization: Bearer <IA_PROCESSAR_SECRET>` (ver src/lib/ia/processar.server.ts);
// só avança filas já criadas (idempotente) e não aceita parâmetros.
export const Route = createFileRoute("/api/public/ia/processar")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { tratarProcessar } = await import("@/lib/ia/processar.server");
        return tratarProcessar(request);
      },
    },
  },
});
