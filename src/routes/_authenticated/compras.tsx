import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { ComprasBoard } from "@/components/features/ComprasBoard";
import { NewPurchaseSheet } from "@/components/compras/NewPurchaseSheet";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useCompras } from "@/lib/compras-store";

export const Route = createFileRoute("/_authenticated/compras")({
  head: () => ({
    meta: [
      { title: "Planejamento de compras — Princípio Gestão de Obras" },
      { name: "description", content: "Quadro de compras: solicitações, aprovações, pedidos comprados, entregas e recebimento no canteiro." },
      { property: "og:title", content: "Planejamento de compras — Princípio" },
      { property: "og:description", content: "Da solicitação ao recebimento no canteiro." },
    ],
  }),
  component: Page,
});

const SOLICITADA = { status: "Solicitada" as const };

function Page() {
  const { projects } = useCompras();
  const [obraId, setObraId] = useState("todas");
  const [nova, setNova] = useState(false);
  return (
    <div>
      <PageHeader
        title="Planejamento de compras"
        description="Acompanhe cada compra da solicitação ao recebimento. Ao confirmar o recebimento, os itens entram no estoque da obra."
        actions={
          <>
            <Select value={obraId} onValueChange={setObraId}>
              <SelectTrigger className="h-10 w-full rounded-xl sm:w-60" aria-label="Filtrar por obra"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Todas as obras</SelectItem>
                {projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button className="w-full rounded-xl sm:w-auto" onClick={() => setNova(true)}><Plus /> Nova solicitação</Button>
          </>
        }
      />
      <ComprasBoard {...(obraId !== "todas" ? { obraId } : {})} />
      <NewPurchaseSheet open={nova} onOpenChange={setNova} {...(obraId !== "todas" ? { defaultProjectId: obraId } : {})} initial={SOLICITADA} />
    </div>
  );
}
