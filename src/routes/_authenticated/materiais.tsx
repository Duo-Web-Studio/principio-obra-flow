import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/layout/PageHeader";
import { MateriaisPanel } from "@/components/features/MateriaisPanel";

export const Route = createFileRoute("/_authenticated/materiais")({
  head: () => ({
    meta: [
      { title: "Planejamento de materiais — Princípio Gestão de Obras" },
      { name: "description", content: "Quantitativos previstos, estoque, necessidade de compra e previsão de consumo dos materiais da obra." },
      { property: "og:title", content: "Planejamento de materiais — Princípio" },
      { property: "og:description", content: "O sistema compara quantitativos com estoque e indica o que comprar e quando." },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <div>
      <PageHeader title="Planejamento de materiais" description="Residencial Aurora · Quantitativos calculados a partir dos serviços do cronograma e comparados com o estoque do canteiro." />
      <MateriaisPanel />
    </div>
  );
}
