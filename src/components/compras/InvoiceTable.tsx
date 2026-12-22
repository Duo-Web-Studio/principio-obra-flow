import { Download, Eye, FileText } from "lucide-react";
import { toast } from "sonner";
import { categoryName, formatDate, sectorName } from "@/lib/compras-config";
import { useCompras } from "@/lib/compras-store";
import { formatBRL } from "@/data/mock";
import type { Invoice } from "@/types/compras";
import { PurchaseStatusBadge } from "./PurchaseStatusBadge";

export function InvoiceTable({ invoices, onOpen }: { invoices: Invoice[]; onOpen: (invoice: Invoice) => void }) {
  const { projectName, supplierName } = useCompras();
  if (invoices.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border py-12 text-center text-sm text-muted-foreground">
        Nenhuma nota fiscal encontrada com os filtros atuais.
      </div>
    );
  }

  return (
    <>
      <div className="hidden overflow-x-auto rounded-2xl border border-line md:block">
        <table className="w-full min-w-[860px] text-sm">
          <thead className="bg-concrete/60 text-left text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-semibold">Nota</th>
              <th className="px-4 py-3 font-semibold">Emissão</th>
              <th className="px-4 py-3 font-semibold">Obra</th>
              <th className="px-4 py-3 font-semibold">Fornecedor</th>
              <th className="px-4 py-3 font-semibold">Setor</th>
              <th className="px-4 py-3 font-semibold">Categoria</th>
              <th className="px-4 py-3 text-right font-semibold">Valor</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {invoices.map((inv) => (
              <tr key={inv.id} className="transition-colors hover:bg-concrete/40">
                <td className="whitespace-nowrap px-4 py-3 font-medium">{inv.invoiceNumber}</td>
                <td className="whitespace-nowrap px-4 py-3 tabular-nums">{formatDate(inv.issueDate)}</td>
                <td className="px-4 py-3">{projectName(inv.projectId)}</td>
                <td className="px-4 py-3">{supplierName(inv.supplierId)}</td>
                <td className="px-4 py-3 text-muted-foreground">{sectorName(inv.sectorId)}</td>
                <td className="px-4 py-3 text-muted-foreground">{categoryName(inv.categoryId)}</td>
                <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums">{formatBRL(inv.value)}</td>
                <td className="px-4 py-3"><PurchaseStatusBadge status={inv.status} /></td>
                <td className="px-4 py-3 text-right">
                  <button onClick={() => onOpen(inv)} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                    <Eye className="size-3.5" /> Visualizar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col gap-2.5 md:hidden">
        {invoices.map((inv) => (
          <button key={inv.id} onClick={() => onOpen(inv)} className="surface surface-hover w-full p-4 text-left">
            <div className="mb-1 flex items-start justify-between gap-3">
              <span className="font-display text-lg font-bold leading-tight">{inv.invoiceNumber}</span>
              <span className="whitespace-nowrap font-semibold tabular-nums">{formatBRL(inv.value)}</span>
            </div>
            <p className="text-sm text-muted-foreground">{supplierName(inv.supplierId)}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span>{formatDate(inv.issueDate)}</span><span>·</span><span>{sectorName(inv.sectorId)}</span>
              <span>·</span><span>{projectName(inv.projectId)}</span>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5">
              <PurchaseStatusBadge status={inv.status} />
              <span className="flex items-center gap-1 text-xs text-muted-foreground"><FileText className="size-3.5" />{inv.fileName}</span>
            </div>
          </button>
        ))}
      </div>
    </>
  );
}

export function InvoiceFileActions({ invoice }: { invoice: Invoice }) {
  const { openFile } = useCompras();
  if (!invoice.filePath) return <p className="text-xs text-muted-foreground">Nenhum arquivo anexado a esta nota.</p>;
  const path = invoice.filePath;
  const abrir = (download?: string) => openFile(path, download).catch((e: unknown) => toast.error(e instanceof Error ? e.message : "Não foi possível abrir o arquivo."));
  const cls = "inline-flex h-9 items-center gap-2 rounded-xl border border-line px-3 text-xs font-medium transition-colors hover:bg-concrete";
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={() => abrir()} className={cls}><Eye className="size-3.5" /> Abrir em nova aba</button>
      <button type="button" onClick={() => abrir(invoice.fileName)} className={cls}><Download className="size-3.5" /> Baixar</button>
    </div>
  );
}
