import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/layout/PageHeader";
import { StageList } from "@/components/features/StageList";

export const Route = createFileRoute("/_authenticated/etapas")({
  validateSearch: (search: Record<string, unknown>): { etapa?: string } =>
    typeof search["etapa"] === "string" ? { etapa: search["etapa"] } : {},
  head: () => ({
    meta: [
      { title: "Etapas e serviços — Princípio Gestão de Obras" },
      { name: "description", content: "Etapas e serviços do Residencial Aurora com progresso, datas, responsáveis e quantitativos." },
      { property: "og:title", content: "Etapas e serviços — Princípio" },
      { property: "og:description", content: "Organize etapas e serviços da obra com reordenação por arrastar e soltar." },
    ],
  }),
  component: Page,
});

function Page() {
  const { etapa } = Route.useSearch();
  return (
    <div>
      <PageHeader title="Etapas e serviços" description="Residencial Aurora · A sequência de etapas alimenta o cronograma, os quantitativos e o planejamento de compras." />
      <StageList key={etapa ?? "default"} {...(etapa ? { initialOpen: etapa } : {})} />
    </div>
  );
}
