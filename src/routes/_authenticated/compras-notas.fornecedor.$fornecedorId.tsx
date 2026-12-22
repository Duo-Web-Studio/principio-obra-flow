import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Mail, Phone, ShoppingBag } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard } from "@/components/shared/StatCard";
import { Reveal } from "@/components/shared/Reveal";
import { applyFilters, ComprasFilters, emptyFilters, type FiltersState } from "@/components/compras/ComprasFilters";
import { PurchaseTable } from "@/components/compras/PurchaseTable";
import { useCompras } from "@/lib/compras-store";
import { formatBRL } from "@/data/mock";

export const Route = createFileRoute("/_authenticated/compras-notas/fornecedor/$fornecedorId")({
  head: () => ({
    meta: [
      { title: "Histórico do fornecedor — Princípio Gestão de Obras" },
      { name: "description", content: "Histórico de compras, notas fiscais e valores negociados com um fornecedor da construtora." },
      { property: "og:title", content: "Histórico do fornecedor — Princípio" },
      { property: "og:description", content: "Compras e notas fiscais por fornecedor." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  const { fornecedorId } = Route.useParams();
  const { purchases, invoices, suppliers, projectName, isLoading } = useCompras();
  const [filters, setFilters] = useState<FiltersState>(emptyFilters);

  const supplier = suppliers.find((s) => s.id === fornecedorId);
  const rows = purchases.filter((p) => p.supplierId === fornecedorId);
  const supplierInvoices = invoices.filter((i) => i.supplierId === fornecedorId);
  const filtered = applyFilters(rows, filters, (p) => `${p.code} ${p.description}`, (p) => p.status);
  const total = rows.reduce((s, p) => s + (p.status === "Cancelada" ? 0 : p.totalValue), 0);

  if (!supplier) {
    return (
      <div className="py-20 text-center">
        <p className="text-sm text-muted-foreground">{isLoading ? "Carregando..." : "Fornecedor não encontrado."}</p>
        <Link to="/compras-notas" className="mt-3 inline-flex text-sm font-medium text-primary hover:underline">Voltar ao arquivo</Link>
      </div>
    );
  }

  const projectsServed = [...new Set(rows.map((r) => r.projectId))];

  return (
    <div>
      <Link to="/compras-notas" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
        <ArrowLeft className="size-4" /> Notas fiscais e compras
      </Link>

      <PageHeader eyebrow="Fornecedor" title={supplier.name} description={supplier.cnpj ? `CNPJ ${supplier.cnpj}` : "CNPJ não informado"} />

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <StatCard label="Total negociado" numericValue={total} format={(v) => formatBRL(v)} icon={<ShoppingBag className="size-4" />} tone="primary" />
        <StatCard label="Compras" numericValue={rows.length} delay={0.05} />
        <StatCard label="Notas fiscais" numericValue={supplierInvoices.length} delay={0.1} />
      </div>

      <Reveal>
        <div className="surface mb-6 grid gap-3 p-5 sm:grid-cols-2">
          <p className="flex items-center gap-2 text-sm"><Phone className="size-4 text-muted-foreground" />{supplier.phone || "—"}</p>
          <p className="flex items-center gap-2 text-sm"><Mail className="size-4 text-muted-foreground" />{supplier.email || "—"}</p>
          <p className="text-sm text-muted-foreground sm:col-span-2">
            Obras atendidas: {projectsServed.map((id) => projectName(id)).join(" · ") || "—"}
          </p>
        </div>
      </Reveal>

      <ComprasFilters value={filters} onChange={setFilters} />
      <PurchaseTable purchases={filtered} />
    </div>
  );
}
