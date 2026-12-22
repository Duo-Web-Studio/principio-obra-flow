import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, BadgeCheck, Copy, Download, FilePlus2, FileText, Paperclip, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Reveal } from "@/components/shared/Reveal";
import { PurchaseStatusBadge } from "@/components/compras/PurchaseStatusBadge";
import { NewInvoiceSheet } from "@/components/compras/NewInvoiceSheet";
import { useCompras } from "@/lib/compras-store";
import { categoryName, costCenterLabel, formatDate, sectorName } from "@/lib/compras-config";
import { formatBRL } from "@/data/mock";
import { purchaseDocumentTypes, purchaseStatuses, type PurchaseDocumentType, type PurchaseStatus } from "@/types/compras";

export const Route = createFileRoute("/_authenticated/compras-notas/compra/$compraId")({
  head: () => ({
    meta: [
      { title: "Detalhes da compra — Princípio Gestão de Obras" },
      { name: "description", content: "Itens, valores, documentos e histórico completo de uma compra registrada no arquivo da construtora." },
      { property: "og:title", content: "Detalhes da compra — Princípio" },
      { property: "og:description", content: "Itens, notas fiscais, documentos e histórico da compra." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  const { compraId } = Route.useParams();
  const navigate = useNavigate();
  const {
    purchases, suppliers, obras, isLoading, supplierName, projectName, etapaNome,
    itemsOf, documentsOf, historyOf, invoiceOf, markAsPaid, setStatus, linkStage, duplicatePurchase, deletePurchase, addDocument, openFile,
  } = useCompras();
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [docType, setDocType] = useState<PurchaseDocumentType>("Comprovante de pagamento");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const purchase = purchases.find((p) => p.id === compraId);
  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    try {
      await fn();
      if (ok) toast.success(ok);
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
      return false;
    } finally {
      setBusy(false);
    }
  };

  if (!purchase) {
    return (
      <div className="py-20 text-center">
        <p className="text-sm text-muted-foreground">{isLoading ? "Carregando..." : "Compra não encontrada."}</p>
        <Link to="/compras-notas" className="mt-3 inline-flex text-sm font-medium text-primary hover:underline">Voltar ao arquivo</Link>
      </div>
    );
  }

  const items = itemsOf(purchase.id);
  const documents = documentsOf(purchase.id);
  const history = historyOf(purchase.id);
  const invoice = invoiceOf(purchase.id);
  const subtotal = items.reduce((s, i) => s + i.totalPrice, 0);
  const supplier = suppliers.find((s) => s.id === purchase.supplierId);
  const etapas = obras.find((o) => o.id === purchase.projectId)?.etapas ?? [];

  return (
    <div>
      <Link to="/compras-notas" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
        <ArrowLeft className="size-4" /> Notas fiscais e compras
      </Link>

      <PageHeader
        eyebrow={purchase.code}
        title={purchase.description}
        description={`${supplierName(purchase.supplierId)} · ${projectName(purchase.projectId)} · ${formatDate(purchase.purchaseDate)}`}
        actions={
          <>
            <Button variant="outline" className="rounded-xl" onClick={() => setInvoiceOpen(true)}><FilePlus2 /> Anexar nota</Button>
            {purchase.status !== "Pago" && purchase.status !== "Cancelada" && (
              <Button className="rounded-xl" disabled={busy} onClick={() => run(() => markAsPaid(purchase.id), "Pagamento confirmado.")}>
                <BadgeCheck /> Marcar como pago
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <Reveal>
            <div className="surface p-5">
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <PurchaseStatusBadge status={purchase.status} />
                <span className="text-xs text-muted-foreground">{categoryName(purchase.categoryId)} · {sectorName(purchase.sectorId)}</span>
                <Select value={purchase.status} onValueChange={(v) => run(() => setStatus(purchase.id, v as PurchaseStatus), "Status atualizado.")} disabled={busy}>
                  <SelectTrigger className="ml-auto h-8 w-48 rounded-lg text-xs" aria-label="Alterar status"><SelectValue /></SelectTrigger>
                  <SelectContent>{purchaseStatuses.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="overflow-x-auto rounded-2xl border border-line">
                <table className="w-full min-w-[560px] text-sm">
                  <thead className="bg-concrete/60 text-left text-xs uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Item</th>
                      <th className="px-4 py-3 text-right font-semibold">Qtd</th>
                      <th className="px-4 py-3 font-semibold">Un</th>
                      <th className="px-4 py-3 text-right font-semibold">Valor un.</th>
                      <th className="px-4 py-3 text-right font-semibold">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {items.map((i) => (
                      <tr key={i.id}>
                        <td className="px-4 py-3">{i.description}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{i.quantity.toLocaleString("pt-BR")}</td>
                        <td className="px-4 py-3 text-muted-foreground">{i.unit}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{formatBRL(i.unitPrice)}</td>
                        <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatBRL(i.totalPrice)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 space-y-1 rounded-2xl bg-concrete p-4 text-sm">
                <div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span className="tabular-nums">{formatBRL(subtotal)}</span></div>
                <div className="flex justify-between text-muted-foreground"><span>Desconto</span><span className="tabular-nums">− {formatBRL(purchase.discount)}</span></div>
                <div className="flex justify-between text-muted-foreground"><span>Frete</span><span className="tabular-nums">{formatBRL(purchase.freight)}</span></div>
                <div className="flex justify-between text-muted-foreground"><span>Outros custos</span><span className="tabular-nums">{formatBRL(purchase.otherCosts)}</span></div>
                <div className="flex items-center justify-between border-t border-line pt-2">
                  <span className="font-medium">Valor final</span>
                  <span className="font-display text-2xl font-bold tabular-nums">{formatBRL(purchase.totalValue)}</span>
                </div>
              </div>
            </div>
          </Reveal>

          <Reveal delay={0.05}>
            <div className="surface p-5">
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Documentos relacionados</p>
              {documents.length === 0 && <p className="text-sm text-muted-foreground">Nenhum documento anexado a esta compra.</p>}
              <div className="mb-3 flex flex-wrap gap-2">
                <Select value={docType} onValueChange={(v) => setDocType(v as PurchaseDocumentType)}>
                  <SelectTrigger className="h-9 w-56 rounded-xl text-xs" aria-label="Tipo de documento"><SelectValue /></SelectTrigger>
                  <SelectContent>{purchaseDocumentTypes.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                </Select>
                <label className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-xl border border-line px-3 text-xs font-medium transition-colors hover:bg-concrete ${busy ? "pointer-events-none opacity-50" : ""}`}>
                  <Paperclip className="size-3.5" /> Anexar documento
                  <input
                    type="file"
                    className="hidden"
                    accept=".pdf,.xml,.jpg,.jpeg,.png"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (f) void run(() => addDocument(purchase.id, docType, f), "Documento anexado.");
                    }}
                  />
                </label>
              </div>
              <ul className="space-y-2">
                {documents.map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-3 rounded-xl border border-line p-3">
                    <span className="flex min-w-0 items-center gap-3">
                      <FileText className="size-4 shrink-0 text-muted-foreground" />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">{d.name}</span>
                        <span className="block text-xs text-muted-foreground">{d.type} · {d.size} · {d.uploadedBy} em {d.uploadedAt}</span>
                      </span>
                    </span>
                    {d.filePath && (
                      <button
                        type="button"
                        onClick={() => openFile(d.filePath!).catch((e: unknown) => toast.error(e instanceof Error ? e.message : "Não foi possível abrir."))}
                        className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-primary hover:underline"
                      >
                        <Download className="size-3.5" /> Abrir
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>

          <Reveal delay={0.1}>
            <div className="surface p-5">
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Histórico</p>
              <ul className="space-y-3">
                {history.map((h) => (
                  <li key={h.id} className="flex gap-3 text-sm">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
                    <span><span className="font-medium">{h.user}</span> {h.description} <span className="text-xs text-muted-foreground">· {h.at}</span></span>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        </div>

        <div className="space-y-4">
          <Reveal delay={0.05}>
            <div className="surface p-5">
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Informações</p>
              <dl className="divide-y divide-line text-sm">
                {[
                  ["Obra", projectName(purchase.projectId)],
                  ["Setor", sectorName(purchase.sectorId)],
                  ["Categoria", categoryName(purchase.categoryId)],
                  ["Fornecedor", supplierName(purchase.supplierId)],
                  ["CNPJ", supplier?.cnpj || "—"],
                  ["Nota fiscal", purchase.invoiceNumber ?? "Sem nota"],
                  ["Pedido", purchase.orderNumber ?? "—"],
                  ["Pagamento", purchase.paymentMethod],
                  ["Centro de custo", costCenterLabel(purchase.costCenterId)],
                  ["Etapa", etapaNome(purchase.etapaId) ?? "Não vinculada"],
                  ["Registrado por", purchase.createdBy],
                ].map(([k, v]) => (
                  <div key={k} className="flex items-start justify-between gap-3 py-2">
                    <dt className="text-muted-foreground">{k}</dt>
                    <dd className="text-right font-medium">{v}</dd>
                  </div>
                ))}
              </dl>
              {purchase.notes && <p className="mt-3 rounded-xl bg-concrete p-3 text-xs text-muted-foreground">{purchase.notes}</p>}
            </div>
          </Reveal>

          <Reveal delay={0.1}>
            <div className="surface space-y-3 p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Ações rápidas</p>
              <Select
                value={purchase.etapaId ?? "nenhuma"}
                disabled={busy}
                onValueChange={(v) => run(() => linkStage(purchase.id, v === "nenhuma" ? null : v), v === "nenhuma" ? "Compra desvinculada da etapa." : "Compra vinculada à etapa.")}
              >
                <SelectTrigger className="h-10 rounded-xl" aria-label="Etapa da obra"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="nenhuma">{etapas.length ? "Não vinculada a etapa" : "A obra não tem etapas"}</SelectItem>
                  {etapas.map((e) => <SelectItem key={e.id} value={e.id}>{e.nome}</SelectItem>)}
                </SelectContent>
              </Select>
              <Button
                variant="outline"
                className="w-full rounded-xl"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    const copy = await duplicatePurchase(purchase.id);
                    if (copy) {
                      toast.success("Compra duplicada.", { description: copy.code });
                      void navigate({ to: "/compras-notas/compra/$compraId", params: { compraId: copy.id } });
                    }
                  } catch (e) {
                    toast.error(e instanceof Error ? e.message : "Não foi possível duplicar.");
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <Copy /> Duplicar compra
              </Button>
              <Button variant="outline" className="w-full rounded-xl text-primary" disabled={busy} onClick={() => setConfirmDelete(true)}>
                <Trash2 /> Excluir compra
              </Button>
              {invoice && (
                <p className="rounded-xl bg-concrete p-3 text-xs text-muted-foreground">
                  Nota {invoice.invoiceNumber} arquivada em {formatDate(invoice.issueDate)} · {invoice.status}
                </p>
              )}
            </div>
          </Reveal>
        </div>
      </div>

      <NewInvoiceSheet open={invoiceOpen} onOpenChange={setInvoiceOpen} defaultProjectId={purchase.projectId} purchaseId={purchase.id} />
      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir a compra {purchase.code}?</AlertDialogTitle>
            <AlertDialogDescription>
              Itens, histórico e anexos da compra serão apagados. Notas fiscais vinculadas continuam no arquivo, sem vínculo. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="rounded-xl"
              onClick={async () => {
                if (await run(() => deletePurchase(purchase.id), "Compra excluída do arquivo.")) void navigate({ to: "/compras-notas" });
              }}
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
