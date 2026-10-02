import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { ObraStageList } from "@/components/obras/ObraStageList";
import { ObraSelect, pickObra } from "@/components/obras/ObraSelect";
import { obrasQuery } from "@/lib/obras-api";
import { useSession } from "./route";

export const Route = createFileRoute("/_authenticated/etapas")({
  validateSearch: (s: Record<string, unknown>): { obra?: string; etapa?: string } => ({
    ...(typeof s["obra"] === "string" ? { obra: s["obra"] } : {}),
    ...(typeof s["etapa"] === "string" ? { etapa: s["etapa"] } : {}),
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(obrasQuery),
  head: () => ({
    meta: [
      { title: "Etapas e serviços — Princípio Gestão de Obras" },
      { name: "description", content: "Etapas e serviços de cada obra com andamento, datas, responsáveis e quantidades." },
      { property: "og:title", content: "Etapas e serviços — Princípio" },
      { property: "og:description", content: "Organize etapas e serviços da obra." },
    ],
  }),
  errorComponent: ({ error }) => <div role="alert" className="surface p-6 text-sm">{error instanceof Error ? error.message : "Erro inesperado"}</div>,
  notFoundComponent: () => <div className="surface p-6 text-sm">Nada encontrado.</div>,
  component: Page,
});

function Page() {
  const { obra: obraId, etapa } = Route.useSearch();
  const navigate = useNavigate();
  const isAdmin = useSession().role === "admin";
  const { data: obras } = useSuspenseQuery(obrasQuery);
  const obra = pickObra(obras, obraId);
  if (!obra) return <NoObra />;
  return (
    <div>
      <PageHeader
        title="Etapas e serviços"
        description={`${obra.nome} · A sequência de etapas alimenta o cronograma.`}
        actions={<ObraSelect obras={obras} value={obra} onChange={(id) => navigate({ to: "/etapas", search: { obra: id } })} />}
      />
      <ObraStageList key={obra.id + (etapa ?? "")} obra={obra} canEdit={isAdmin} {...(etapa ? { initialOpen: etapa } : {})} />
    </div>
  );
}

export function NoObra() {
  return (
    <div className="surface flex flex-col items-center gap-3 py-20 text-center">
      <p className="font-display text-2xl font-bold">Nenhuma obra cadastrada</p>
      <p className="text-sm text-muted-foreground">Cadastre uma obra para começar.</p>
      <Button asChild className="rounded-xl"><Link to="/obras">Ir para Obras</Link></Button>
    </div>
  );
}
