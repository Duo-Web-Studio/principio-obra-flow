import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { ComprasBoard } from "@/components/features/ComprasBoard";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/compras")({
  head: () => ({
    meta: [
      { title: "Planejamento de compras — Princípio Gestão de Obras" },
      { name: "description", content: "Kanban de compras: necessidades identificadas, cotações, aprovações, pedidos comprados e recebidos." },
      { property: "og:title", content: "Planejamento de compras — Princípio" },
      { property: "og:description", content: "Da necessidade identificada ao recebimento no canteiro." },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <div>
      <PageHeader
        title="Planejamento de compras"
        description="Residencial Aurora · Solicitações geradas a partir das necessidades das etapas. Clique em um pedido para ver cotações."
        actions={<Button variant="outline" className="w-full rounded-xl sm:w-auto" onClick={() => toast.info("Nova solicitação", { description: "Na demo, as solicitações são geradas a partir das etapas." })}><Plus /> Nova solicitação</Button>}
      />
      <ComprasBoard />
    </div>
  );
}
