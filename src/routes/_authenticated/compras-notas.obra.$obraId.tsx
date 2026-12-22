import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, FilePlus2, FileText, Plus, ShoppingBag } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatCard } from "@/components/shared/StatCard";
import { Reveal } from "@/components/shared/Reveal";
import { applyFilters, ComprasFilters, emptyFilters, type FiltersState } from "@/components/compras/ComprasFilters";
import { PurchaseTable } from "@/components/compras/PurchaseTable";
import { InvoiceTable } from "@/components/compras/InvoiceTable";
import { NewPurchaseSheet } from "@/components/compras/NewPurchaseSheet";
import { NewInvoiceSheet } from "@/components/compras/NewInvoiceSheet";
import { InvoiceFileActions } from "@/components/compras/InvoiceTable";
import { PurchaseStatusBadge } from "@/components/compras/PurchaseStatusBadge";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useCompras } from "@/lib/compras-store";
import { formatDate, sectorName, sectors } from "@/lib/compras-config";
import type { Invoice } from "@/types/compras";
import { formatBRL } from "@/data/mock";

export const Route = createFileRoute("/_authenticated/compras-notas/obra/$obraId")({
  head: () => ({
    meta: [
      { title: "Arquivo de compras da obra — Princípio Gestão de Obras" },
      { name: "description", content: "Todas as compras, notas fiscais e gastos por setor de uma obra da construtora Princípio." },
      { property: "og:title", content: "Arquivo de compras da obra — Princípio" },
      { property: "og:description", content: "Compras, notas e gastos por setor da obra." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  const { obraId } = Route.useParams();
  const { purchases, invoices, projects, supplierName, isLoading } = useCompras();
  const [filters, setFilters] = useState<FiltersState>(emptyFilters);
  const [newPurchase, setNewPurchase] = useState(false);
  const [newInvoice, setNewInvoice] = useState(false);
  const [openInvoice, setOpenInvoice] = useState<Invoice | null>(null);

  const project = projects.find((p) => p.id === obraId);
  const projectPurchases = useMemo(() => purchases.filter((p) => p.projectId === obraId), [obraId, purchases]);
  const projectInvoices = useMemo(() => invoices.filter((i) => i.projectId === obraId), [invoices, obraId]);

  const filtered = applyFilters(projectPurchases, filters, (p) => `${p.code} ${p.description} ${supplierName(p.supplierId)}`, (p) => p.status);
  const filteredInvoices = applyFilters(projectInvoices, filters, (i) => `${i.invoiceNumber} ${supplierName(i.supplierId)}`);

  if (!project) {
    return (
      <div className="py-20 text-center">
        <p className="text-sm text-muted-foreground">{isLoading ? "Carregando..." : "Obra não encontrada."}</p>
        <Link to="/compras-notas" className="mt-3 inline-flex text-sm font-medium text-primary hover:underline">Voltar ao arquivo</Link>
      </div>
    );
  }

  const total = projectPurchases.reduce((s, p) => s + (p.status === "Cancelada" ? 0 : p.totalValue), 0);
  const sectorRows = sectors
    .map((s) => {
      const rows = projectPurchases.filter((p) => p.sectorId === s.id && p.status !== "Cancelada");
      return { sector: s, count: rows.length, value: rows.reduce((acc, p) => acc + p.totalValue, 0) };
    })
    .filter((r) => r.count > 0)
    .sort((a, b) => b.value - a.value);

  return (
    <div>
      <Link to="/compras-notas" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
        <ArrowLeft className="size-4" /> Notas fiscais e compras
      </Link>

      <PageHeader
        eyebrow="Arquivo da obra"
        title={project.name}
        description={`${project.client} · ${project.city}`}
        actions={
          <>
            <Button variant="outline" className="w-full rounded-xl sm:w-auto" onClick={() => setNewInvoice(true)}><FilePlus2 /> Arquivar nota</Button>
            <Button className="w-full rounded-xl sm:w-auto" onClick={() => setNewPurchase(true)}><Plus /> Nova compra</Button>
          </>
        }
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <StatCard label="Total comprado" numericValue={total} format={(v) => formatBRL(v)} icon={<ShoppingBag className="size-4" />} tone="primary" />
        <StatCard label="Compras" numericValue={projectPurchases.length} delay={0.05} />
        <StatCard label="Notas arquivadas" numericValue={projectInvoices.length} icon={<FileText className="size-4" />} delay={0.1} />
      </div>

      <Reveal>
        <div className="mb-6">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Setores da obra</p>
          {sectorRows.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma compra registrada nesta obra.</p>}
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {sectorRows.map((row) => (
              <Link
                key={row.sector.id}
                to="/compras-notas/obra/$obraId/setor/$setorId"
                params={{ obraId, setorId: row.sector.id }}
                className="surface surface-hover flex items-center justify-between gap-3 p-4"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{row.sector.name}</span>
                  <span className="block text-xs text-muted-foreground">{row.count} compras</span>
                </span>
                <span className="whitespace-nowrap font-semibold tabular-nums">{formatBRL(row.value)}</span>
              </Link>
            ))}
          </div>
        </div>
      </Reveal>

      <Tabs defaultValue="compras">
        <TabsList className="rounded-xl">
          <TabsTrigger value="compras" className="rounded-lg">Compras</TabsTrigger>
          <TabsTrigger value="notas" className="rounded-lg">Notas fiscais</TabsTrigger>
        </TabsList>
        <TabsContent value="compras" className="mt-5">
          <ComprasFilters value={filters} onChange={setFilters} hideProject />
          <PurchaseTable purchases={filtered} showProject={false} />
        </TabsContent>
        <TabsContent value="notas" className="mt-5">
          <ComprasFilters value={filters} onChange={setFilters} hideProject showStatus={false} />
          <InvoiceTable invoices={filteredInvoices} onOpen={setOpenInvoice} />
        </TabsContent>
      </Tabs>

      <NewPurchaseSheet open={newPurchase} onOpenChange={setNewPurchase} defaultProjectId={obraId} />
      <NewInvoiceSheet open={newInvoice} onOpenChange={setNewInvoice} defaultProjectId={obraId} />
      <Sheet open={!!openInvoice} onOpenChange={(o) => !o && setOpenInvoice(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          {openInvoice && (
            <>
              <SheetHeader>
                <div className="flex items-center gap-2">
                  <PurchaseStatusBadge status={openInvoice.status} />
                  <span className="text-xs text-muted-foreground">Emitida em {formatDate(openInvoice.issueDate)}</span>
                </div>
                <SheetTitle className="font-display text-2xl">{openInvoice.invoiceNumber}</SheetTitle>
                <SheetDescription>{supplierName(openInvoice.supplierId)} · {sectorName(openInvoice.sectorId)} · {formatBRL(openInvoice.value)}</SheetDescription>
              </SheetHeader>
              <div className="mt-6"><InvoiceFileActions invoice={openInvoice} /></div>
              {openInvoice.purchaseId && (
                <Link to="/compras-notas/compra/$compraId" params={{ compraId: openInvoice.purchaseId }} className="mt-4 inline-flex text-sm font-medium text-primary hover:underline">
                  Ver compra vinculada
                </Link>
              )}
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
