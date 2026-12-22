import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, CalendarDays, Check, ExternalLink, Truck } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { PurchaseStatusBadge } from "@/components/compras/PurchaseStatusBadge";
import { formatBRL } from "@/data/mock";
import { formatDate } from "@/lib/compras-config";
import { useCompras } from "@/lib/compras-store";
import { registrarMovimento, todayISO } from "@/lib/obras-api";
import { cn } from "@/lib/utils";
import type { Purchase, PurchaseStatus } from "@/types/compras";

/** Colunas do fluxo de compra; Pago e Cancelada ficam no arquivo (Notas fiscais e compras). */
const colunas: PurchaseStatus[] = ["Solicitada", "Aprovada", "Comprada", "Aguardando entrega", "Entregue"];
const proxima: Partial<Record<PurchaseStatus, { status: PurchaseStatus; label: string }>> = {
  Solicitada: { status: "Aprovada", label: "Aprovar compra" },
  Aprovada: { status: "Comprada", label: "Marcar como comprada" },
  Comprada: { status: "Aguardando entrega", label: "Aguardando entrega" },
  "Aguardando entrega": { status: "Entregue", label: "Confirmar recebimento" },
};

export function ComprasBoard({ obraId }: { obraId?: string }) {
  const qc = useQueryClient();
  const { purchases, itemsOf, supplierName, projectName, etapaNome, setStatus, markAsPaid, isLoading } = useCompras();
  const [openId, setOpenId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeCol, setActiveCol] = useState(0);

  const visiveis = purchases.filter((p) => !obraId || p.projectId === obraId);
  const current = openId ? purchases.find((p) => p.id === openId) ?? null : null;

  const onTrackScroll = () => {
    const track = trackRef.current;
    const first = track?.children[0]?.children[0] as HTMLElement | undefined;
    if (!track || !first) return;
    const step = first.offsetWidth + 16; // gap-4
    setActiveCol(Math.min(colunas.length - 1, Math.round(track.scrollLeft / step)));
  };

  const avancar = async (p: Purchase) => {
    const n = proxima[p.status];
    if (!n) return;
    setBusy(true);
    try {
      await setStatus(p.id, n.status);
      if (n.status === "Entregue") {
        // Recebimento: cada item entra no estoque da obra (saldo derivado em src/lib/estoque.ts).
        const itens = itemsOf(p.id);
        for (const i of itens) {
          await registrarMovimento({ obra_id: p.projectId, material: i.description, unidade: i.unit, tipo: "entrada", quantidade: i.quantity, data: todayISO(), observacao: `Recebimento ${p.code}` });
        }
        await qc.invalidateQueries({ queryKey: ["obras", "estoque", p.projectId] });
        toast.success("Recebimento confirmado.", { description: `${itens.length} item(ns) lançados no estoque da obra.` });
      } else toast.success(`Compra movida para "${n.status}".`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível atualizar a compra.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div ref={trackRef} onScroll={onTrackScroll} className="snap-x snap-mandatory overflow-x-auto pb-2 scrollbar-thin">
        <div className="flex gap-4 sm:grid sm:min-w-[1100px] sm:grid-cols-5">
          {colunas.map((col) => {
            const items = visiveis.filter((p) => p.status === col);
            return (
              <div key={col} className="flex w-[85%] shrink-0 snap-center flex-col rounded-2xl bg-concrete/60 p-2.5 sm:w-auto">
                <div className="mb-2 flex items-center justify-between px-1.5 py-1">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{col}</p>
                  <span className="grid size-5 place-items-center rounded-md bg-card text-[11px] font-semibold">{items.length}</span>
                </div>
                <div className="flex flex-1 flex-col gap-2.5">
                  <AnimatePresence initial={false}>
                    {items.map((p) => {
                      const itens = itemsOf(p.id);
                      return (
                        <motion.button
                          key={p.id}
                          layout
                          initial={{ opacity: 0, scale: 0.96, y: 6 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.96 }}
                          onClick={() => setOpenId(p.id)}
                          className="surface surface-hover w-full p-4 text-left"
                        >
                          <p className="font-display text-lg font-bold">{p.code}</p>
                          <p className="text-sm font-medium">{p.description}</p>
                          <p className="truncate text-xs text-muted-foreground">{etapaNome(p.etapaId) ?? projectName(p.projectId)}</p>
                          <ul className="mt-2 space-y-0.5 text-xs text-muted-foreground">
                            {itens.slice(0, 3).map((i) => <li key={i.id}><span className="font-medium text-foreground">{i.quantity.toLocaleString("pt-BR")} {i.unit}</span> {i.description}</li>)}
                            {itens.length > 3 && <li>+{itens.length - 3} itens</li>}
                          </ul>
                          <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5 text-xs">
                            <span className="flex items-center gap-1 text-muted-foreground"><CalendarDays className="size-3.5" />{formatDate(p.purchaseDate).slice(0, 5)}</span>
                            {p.totalValue > 0 ? <span className="font-semibold tabular-nums">{formatBRL(p.totalValue)}</span> : <span className="text-primary">Cotar</span>}
                          </div>
                        </motion.button>
                      );
                    })}
                  </AnimatePresence>
                  {items.length === 0 && <div className="rounded-xl border border-dashed border-border py-8 text-center text-xs text-muted-foreground">{isLoading ? "Carregando..." : "Nenhuma compra"}</div>}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-3 flex items-center justify-center gap-1.5 sm:hidden">
        {colunas.map((col, i) => (
          <span key={col} className={cn("h-1.5 rounded-full transition-all", i === activeCol ? "w-5 bg-primary" : "w-1.5 bg-border")} />
        ))}
      </div>

      <Sheet open={!!current} onOpenChange={(o) => !o && setOpenId(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          {current && (
            <>
              <SheetHeader>
                <div className="flex items-center gap-2"><PurchaseStatusBadge status={current.status} /><span className="text-xs text-muted-foreground">{formatDate(current.purchaseDate)}</span></div>
                <SheetTitle className="font-display text-2xl">{current.code}</SheetTitle>
                <SheetDescription>{current.description} · {projectName(current.projectId)}{etapaNome(current.etapaId) ? ` · ${etapaNome(current.etapaId)}` : ""}</SheetDescription>
              </SheetHeader>
              <div className="mt-6 space-y-6">
                <section>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Itens</p>
                  <ul className="divide-y divide-line rounded-2xl border border-line">
                    {itemsOf(current.id).map((i) => (
                      <li key={i.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                        <span className="min-w-0">{i.description}</span>
                        <span className="whitespace-nowrap font-semibold tabular-nums">{i.quantity.toLocaleString("pt-BR")} {i.unit}</span>
                      </li>
                    ))}
                  </ul>
                </section>
                <div className="flex items-center justify-between rounded-2xl bg-concrete p-4">
                  <span className="text-sm text-muted-foreground">{supplierName(current.supplierId)}</span>
                  <span className="font-display text-2xl font-bold tabular-nums">{formatBRL(current.totalValue)}</span>
                </div>
                {proxima[current.status] && (
                  <Button className="w-full rounded-xl" disabled={busy} onClick={() => avancar(current)}>
                    {current.status === "Aguardando entrega" ? <Check /> : current.status === "Comprada" ? <Truck /> : null}
                    {proxima[current.status]!.label}
                    {current.status === "Solicitada" && <ArrowRight />}
                  </Button>
                )}
                {current.status === "Entregue" && (
                  <Button
                    className="w-full rounded-xl"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await markAsPaid(current.id);
                        toast.success("Pagamento confirmado.");
                        setOpenId(null);
                      } catch (e) {
                        toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <Check /> Marcar como pago
                  </Button>
                )}
                <Button asChild variant="outline" className="w-full rounded-xl">
                  <Link to="/compras-notas/compra/$compraId" params={{ compraId: current.id }}><ExternalLink /> Ver detalhes da compra</Link>
                </Button>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
