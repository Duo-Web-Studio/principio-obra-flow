import { useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AlertTriangle, Building2, FilePlus2, FileText, Info, Plus, ReceiptText, ShoppingBag, TriangleAlert } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { StatCard } from "@/components/shared/StatCard";
import { Reveal } from "@/components/shared/Reveal";
import { applyFilters, ComprasFilters, emptyFilters, type FiltersState } from "@/components/compras/ComprasFilters";
import { PurchaseTable } from "@/components/compras/PurchaseTable";
import { InvoiceFileActions, InvoiceTable } from "@/components/compras/InvoiceTable";
import { SectorBreakdown } from "@/components/compras/SectorBreakdown";
import { NewPurchaseSheet } from "@/components/compras/NewPurchaseSheet";
import { NewInvoiceSheet } from "@/components/compras/NewInvoiceSheet";
import { PurchaseStatusBadge } from "@/components/compras/PurchaseStatusBadge";
import { useCompras } from "@/lib/compras-store";
import { categoryName, formatDate, purchaseCategories, sectorName, sectors } from "@/lib/compras-config";
import { formatBRL } from "@/data/mock";
import type { Invoice } from "@/types/compras";

export const Route = createFileRoute("/_authenticated/compras-notas/")({
  head: () => ({
    meta: [
      { title: "Notas fiscais e compras — Princípio Gestão de Obras" },
      { name: "description", content: "Arquive, organize e consulte todas as compras e notas fiscais da construtora por obra, setor, categoria e fornecedor." },
      { property: "og:title", content: "Notas fiscais e compras — Princípio" },
      { property: "og:description", content: "Arquivo completo de compras e notas fiscais das obras." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

const alertIcon = { danger: TriangleAlert, warning: AlertTriangle, info: Info } as const;

function Page() {
  const navigate = useNavigate();
  const { purchases, invoices, pendencies, alerts, projects, suppliers, supplierName, projectName, isLoading } = useCompras();
  const [filters, setFilters] = useState<FiltersState>(emptyFilters);
  const [newPurchase, setNewPurchase] = useState(false);
  const [newInvoice, setNewInvoice] = useState(false);
  const [openInvoice, setOpenInvoice] = useState<Invoice | null>(null);

  const filteredPurchases = useMemo(
    () => applyFilters(purchases, filters, (p) => `${p.code} ${p.description} ${supplierName(p.supplierId)} ${p.invoiceNumber ?? ""}`, (p) => p.status),
    [filters, purchases, supplierName],
  );
  const filteredInvoices = useMemo(
    () => applyFilters(invoices, filters, (i) => `${i.invoiceNumber} ${supplierName(i.supplierId)} ${i.fileName}`),
    [filters, invoices, supplierName],
  );

  const total = purchases.reduce((s, p) => s + (p.status === "Cancelada" ? 0 : p.totalValue), 0);
  const openPendencies = pendencies.filter((p) => p.status !== "Resolvida");

  const byProject = projects.map((proj) => {
    const rows = purchases.filter((p) => p.projectId === proj.id && p.status !== "Cancelada");
    return { id: proj.id, label: proj.name, value: rows.reduce((s, p) => s + p.totalValue, 0), count: rows.length };
  }).filter((r) => r.count > 0).sort((a, b) => b.value - a.value);

  const bySector = sectors.map((s) => {
    const rows = purchases.filter((p) => p.sectorId === s.id && p.status !== "Cancelada");
    return { id: s.id, label: s.name, value: rows.reduce((acc, p) => acc + p.totalValue, 0), count: rows.length };
  }).filter((r) => r.value > 0).sort((a, b) => b.value - a.value).slice(0, 8);

  const byCategory = purchaseCategories.map((c) => {
    const rows = purchases.filter((p) => p.categoryId === c.id && p.status !== "Cancelada");
    return { id: c.id, label: c.name, value: rows.reduce((acc, p) => acc + p.totalValue, 0), count: rows.length };
  }).filter((r) => r.value > 0).sort((a, b) => b.value - a.value).slice(0, 8);

  const supplierRows = suppliers.map((s) => {
    const rows = purchases.filter((p) => p.supplierId === s.id && p.status !== "Cancelada");
    return { supplier: s, count: rows.length, value: rows.reduce((acc, p) => acc + p.totalValue, 0) };
  }).sort((a, b) => b.value - a.value || a.supplier.name.localeCompare(b.supplier.name));

  return (
    <div>
      <PageHeader
        eyebrow="Arquivo financeiro da obra"
        title="Notas fiscais e compras"
        description="Arquive, organize e consulte todas as compras e notas fiscais por obra, setor, categoria, fornecedor e período."
        actions={
          <>
            <Button variant="outline" className="w-full rounded-xl sm:w-auto" onClick={() => setNewInvoice(true)}>
              <FilePlus2 /> Arquivar nota
            </Button>
            <Button className="w-full rounded-xl sm:w-auto" onClick={() => setNewPurchase(true)}>
              <Plus /> Nova compra
            </Button>
          </>
        }
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total comprado" numericValue={total} format={(v) => formatBRL(v)} icon={<ShoppingBag className="size-4" />} tone="primary" />
        <StatCard label="Compras registradas" numericValue={purchases.length} icon={<ReceiptText className="size-4" />} delay={0.05} />
        <StatCard label="Notas arquivadas" numericValue={invoices.length} icon={<FileText className="size-4" />} delay={0.1} />
        <StatCard label="Pendências" numericValue={openPendencies.length} icon={<AlertTriangle className="size-4" />} delay={0.15} hint="Compras sem nota, sem comprovante ou aguardando pagamento" />
      </div>

      <Tabs defaultValue="visao" className="w-full">
        <div className="w-full max-w-full overflow-x-auto pb-1">
          <TabsList className="w-max rounded-xl">
            <TabsTrigger value="visao" className="rounded-lg">Visão geral</TabsTrigger>
            <TabsTrigger value="compras" className="rounded-lg">Compras</TabsTrigger>
            <TabsTrigger value="notas" className="rounded-lg">Notas fiscais</TabsTrigger>
            <TabsTrigger value="fornecedores" className="rounded-lg">Fornecedores</TabsTrigger>
            <TabsTrigger value="pendencias" className="rounded-lg">Pendências</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="visao" className="mt-5 space-y-5">
          <Reveal>
            <div className="grid gap-3 lg:grid-cols-3">
              <SectorBreakdown title="Gasto por obra" rows={byProject} />
              <SectorBreakdown title="Gasto por setor" rows={bySector} />
              <SectorBreakdown title="Gasto por categoria" rows={byCategory} />
            </div>
          </Reveal>

          <Reveal delay={0.05}>
            <div className="grid gap-3 lg:grid-cols-2">
              <div className="surface min-w-0 p-5">
                <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Alertas</p>
                {alerts.length === 0 && <p className="text-sm text-muted-foreground">{isLoading ? "Carregando..." : "Nenhum alerta. Registre compras para acompanhar pendências."}</p>}
                <ul className="space-y-2.5">
                  {alerts.map((a) => {
                    const Icon = alertIcon[a.tone];
                    return (
                      <li key={a.id} className="flex gap-3 rounded-xl border border-line p-3">
                        <Icon className={a.tone === "danger" ? "size-4 shrink-0 text-primary" : "size-4 shrink-0 text-muted-foreground"} />
                        <div className="min-w-0">
                          <p className="text-sm font-medium break-words">{a.title}</p>
                          <p className="text-xs text-muted-foreground break-words">{a.detail}</p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="surface min-w-0 p-5">
                <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Obras</p>
                {projects.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma obra cadastrada.</p>}
                <ul className="space-y-2">
                  {projects.map((proj) => {
                    const rows = purchases.filter((p) => p.projectId === proj.id);
                    const value = rows.reduce((s, p) => s + (p.status === "Cancelada" ? 0 : p.totalValue), 0);
                    return (
                      <li key={proj.id}>
                        <Link
                          to="/compras-notas/obra/$obraId"
                          params={{ obraId: proj.id }}
                          className="flex items-center justify-between gap-3 rounded-xl border border-line p-3 transition-colors hover:bg-concrete/50"
                        >
                          <span className="flex min-w-0 flex-1 items-center gap-3">
                            <Building2 className="size-4 shrink-0 text-muted-foreground" />
                            <span className="min-w-0">
                              <span className="block truncate text-sm font-medium">{proj.name}</span>
                              <span className="block text-xs text-muted-foreground">{rows.length} compras · {proj.city}</span>
                            </span>
                          </span>
                          <span className="whitespace-nowrap text-sm font-semibold tabular-nums">{formatBRL(value)}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          </Reveal>

          <Reveal delay={0.1}>
            <div>
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Últimas compras</p>
              <PurchaseTable purchases={purchases.slice(0, 6)} />
            </div>
          </Reveal>
        </TabsContent>

        <TabsContent value="compras" className="mt-5">
          <ComprasFilters value={filters} onChange={setFilters} />
          <PurchaseTable purchases={filteredPurchases} />
        </TabsContent>

        <TabsContent value="notas" className="mt-5">
          <ComprasFilters value={filters} onChange={setFilters} showStatus={false} />
          <InvoiceTable invoices={filteredInvoices} onOpen={setOpenInvoice} />
        </TabsContent>

        <TabsContent value="fornecedores" className="mt-5">
          {supplierRows.length === 0 && (
            <div className="rounded-2xl border border-dashed border-border py-12 text-center text-sm text-muted-foreground">
              Nenhum fornecedor cadastrado. Cadastre pelo botão "+" ao lado do fornecedor em "Nova compra".
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {supplierRows.map((row) => (
              <Link
                key={row.supplier.id}
                to="/compras-notas/fornecedor/$fornecedorId"
                params={{ fornecedorId: row.supplier.id }}
                className="surface surface-hover p-5"
              >
                <p className="font-display text-lg font-bold leading-tight">{row.supplier.name}</p>
                <p className="text-xs text-muted-foreground">{row.supplier.cnpj ? `CNPJ ${row.supplier.cnpj}` : "CNPJ não informado"}</p>
                <div className="mt-4 flex items-end justify-between border-t border-line pt-3">
                  <span className="text-xs text-muted-foreground">{row.count} compras</span>
                  <span className="font-display text-xl font-bold tabular-nums">{formatBRL(row.value)}</span>
                </div>
              </Link>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="pendencias" className="mt-5 space-y-2.5">
          {openPendencies.length === 0 && (
            <div className="rounded-2xl border border-dashed border-border py-12 text-center text-sm text-muted-foreground">
              Nenhuma pendência em aberto.
            </div>
          )}
          {openPendencies.map((p) => (
            <div key={p.id} className="surface flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <PurchaseStatusBadge status={p.status} />
                  <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{p.type}</span>
                </div>
                <p className="text-sm font-medium">{p.description}</p>
                <p className="text-xs text-muted-foreground">Responsável: {p.responsible} · {p.date}</p>
              </div>
              <Button
                variant="outline"
                className="shrink-0 rounded-xl"
                onClick={() => p.purchaseId && navigate({ to: "/compras-notas/compra/$compraId", params: { compraId: p.purchaseId } })}
              >
                {p.action}
              </Button>
            </div>
          ))}
        </TabsContent>
      </Tabs>

      <NewPurchaseSheet open={newPurchase} onOpenChange={setNewPurchase} />
      <NewInvoiceSheet open={newInvoice} onOpenChange={setNewInvoice} />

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
                <SheetDescription>{supplierName(openInvoice.supplierId)} · {openInvoice.fileName}</SheetDescription>
              </SheetHeader>
              <dl className="mt-6 divide-y divide-line rounded-2xl border border-line text-sm">
                {[
                  ["Obra", projectName(openInvoice.projectId)],
                  ["Setor", sectorName(openInvoice.sectorId)],
                  ["Categoria", categoryName(openInvoice.categoryId)],
                  ["Valor", formatBRL(openInvoice.value)],
                ].map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between px-4 py-2.5">
                    <dt className="text-muted-foreground">{k}</dt>
                    <dd className="font-medium">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-4"><InvoiceFileActions invoice={openInvoice} /></div>
              {openInvoice.purchaseId && (
                <Link
                  to="/compras-notas/compra/$compraId"
                  params={{ compraId: openInvoice.purchaseId }}
                  onClick={() => setOpenInvoice(null)}
                  className="mt-4 inline-flex text-sm font-medium text-primary hover:underline"
                >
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
