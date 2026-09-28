import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ShoppingBag } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard } from "@/components/shared/StatCard";
import { applyFilters, ComprasFilters, emptyFilters, type FiltersState } from "@/components/compras/ComprasFilters";
import { PurchaseTable } from "@/components/compras/PurchaseTable";
import { useCompras } from "@/lib/compras-store";
import { comprasProjects, sectorName, supplierName } from "@/data/compras-mock";
import { formatBRL } from "@/data/mock";

export const Route = createFileRoute("/_authenticated/compras-notas/obra/$obraId_/setor/$setorId")({
  head: () => ({
    meta: [
      { title: "Compras por setor da obra — Princípio Gestão de Obras" },
      { name: "description", content: "Compras e notas fiscais de um setor específico da obra, com valores e fornecedores." },
      { property: "og:title", content: "Compras por setor da obra — Princípio" },
      { property: "og:description", content: "Gastos do setor dentro do arquivo da obra." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  const { obraId, setorId } = Route.useParams();
  const { purchases } = useCompras();
  const [filters, setFilters] = useState<FiltersState>(emptyFilters);

  const project = comprasProjects.find((p) => p.id === obraId);
  const rows = purchases.filter((p) => p.projectId === obraId && p.sectorId === setorId);
  const filtered = applyFilters(rows, filters, (p) => `${p.code} ${p.description} ${supplierName(p.supplierId)}`, (p) => p.status);
  const total = rows.reduce((s, p) => s + (p.status === "Cancelada" ? 0 : p.totalValue), 0);

  return (
    <div>
      <Link
        to="/compras-notas/obra/$obraId"
        params={{ obraId }}
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> {project?.name ?? "Voltar"}
      </Link>

      <PageHeader
        eyebrow={project?.name ?? "Obra"}
        title={sectorName(setorId)}
        description="Compras registradas neste setor da obra, com fornecedores, notas fiscais e valores."
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        <StatCard label="Total do setor" numericValue={total} format={(v) => formatBRL(v)} icon={<ShoppingBag className="size-4" />} tone="primary" />
        <StatCard label="Compras" numericValue={rows.length} delay={0.05} />
      </div>

      <ComprasFilters value={filters} onChange={setFilters} hideProject />
      <PurchaseTable purchases={filtered} showProject={false} />
    </div>
  );
}
