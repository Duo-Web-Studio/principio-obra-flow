import { Link } from "@tanstack/react-router";
import { ChevronRight, FileText } from "lucide-react";
import { categoryName, formatDate, sectorName } from "@/lib/compras-config";
import { useCompras } from "@/lib/compras-store";
import { formatBRL } from "@/data/mock";
import type { Purchase } from "@/types/compras";
import { PurchaseStatusBadge } from "./PurchaseStatusBadge";

export function PurchaseTable({ purchases, showProject = true }: { purchases: Purchase[]; showProject?: boolean }) {
  const { projectName, supplierName } = useCompras();
  if (purchases.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border py-12 text-center text-sm text-muted-foreground">
        Nenhuma compra encontrada com os filtros atuais.
      </div>
    );
  }

  return (
    <>
      {/* Desktop / tablet */}
      <div className="hidden overflow-x-auto rounded-2xl border border-line md:block">
        <table className="w-full min-w-[880px] text-sm">
          <thead className="bg-concrete/60 text-left text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-semibold">Data</th>
              {showProject && <th className="px-4 py-3 font-semibold">Obra</th>}
              <th className="px-4 py-3 font-semibold">Fornecedor</th>
              <th className="px-4 py-3 font-semibold">Setor</th>
              <th className="px-4 py-3 font-semibold">Categoria</th>
              <th className="px-4 py-3 font-semibold">Nota fiscal</th>
              <th className="px-4 py-3 text-right font-semibold">Valor</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {purchases.map((p) => (
              <tr key={p.id} className="transition-colors hover:bg-concrete/40">
                <td className="whitespace-nowrap px-4 py-3 tabular-nums">{formatDate(p.purchaseDate)}</td>
                {showProject && <td className="px-4 py-3">{projectName(p.projectId)}</td>}
                <td className="px-4 py-3 font-medium">{supplierName(p.supplierId)}</td>
                <td className="px-4 py-3 text-muted-foreground">{sectorName(p.sectorId)}</td>
                <td className="px-4 py-3 text-muted-foreground">{categoryName(p.categoryId)}</td>
                <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                  {p.invoiceNumber ?? <span className="text-warning-foreground/80">Sem nota</span>}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums">{formatBRL(p.totalValue)}</td>
                <td className="px-4 py-3"><PurchaseStatusBadge status={p.status} /></td>
                <td className="px-4 py-3 text-right">
                  <Link
                    to="/compras-notas/compra/$compraId"
                    params={{ compraId: p.id }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    Detalhes <ChevronRight className="size-3.5" />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile */}
      <div className="flex flex-col gap-2.5 md:hidden">
        {purchases.map((p) => (
          <Link
            key={p.id}
            to="/compras-notas/compra/$compraId"
            params={{ compraId: p.id }}
            className="surface surface-hover block p-4"
          >
            <div className="mb-1 flex items-start justify-between gap-3">
              <span className="font-display text-lg font-bold leading-tight">{supplierName(p.supplierId)}</span>
              <span className="whitespace-nowrap font-semibold tabular-nums">{formatBRL(p.totalValue)}</span>
            </div>
            <p className="text-sm text-muted-foreground">{p.description}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span>{formatDate(p.purchaseDate)}</span>
              <span>·</span>
              <span>{sectorName(p.sectorId)}</span>
              {showProject && <><span>·</span><span>{projectName(p.projectId)}</span></>}
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5">
              <PurchaseStatusBadge status={p.status} />
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <FileText className="size-3.5" />{p.invoiceNumber ?? "Sem nota"}
              </span>
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}
