import { useEffect, useRef, useState } from "react";
import { ArrowRight, CalendarDays, Check, Sparkles, Truck } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { useDemo } from "@/lib/demo-store";
import { formatBRL, pedidoColunas, type Pedido, type PedidoStatus } from "@/data/mock";
import { cn } from "@/lib/utils";

export function ComprasBoard() {
  const { pedidos, highlightPedido, setHighlightPedido, aprovarPedido, movePedido } = useDemo();
  const [open, setOpen] = useState<Pedido | null>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeCol, setActiveCol] = useState(0);

  const onTrackScroll = () => {
    const track = trackRef.current;
    const first = track?.children[0]?.children[0] as HTMLElement | undefined;
    if (!track || !first) return;
    const step = first.offsetWidth + 16; // gap-4
    setActiveCol(Math.min(pedidoColunas.length - 1, Math.round(track.scrollLeft / step)));
  };

  useEffect(() => {
    if (!highlightPedido) return;
    const t = setTimeout(() => setHighlightPedido(null), 4000);
    return () => clearTimeout(t);
  }, [highlightPedido, setHighlightPedido]);

  const current = open ? pedidos.find((p) => p.id === open.id) ?? open : null;
  const melhor = current ? [...current.fornecedores].sort((a, b) => a.valor - b.valor)[0] : undefined;

  const next = (s: PedidoStatus): PedidoStatus | null => {
    const i = pedidoColunas.indexOf(s);
    return pedidoColunas[i + 1] ?? null;
  };

  return (
    <>
      <div ref={trackRef} onScroll={onTrackScroll} className="snap-x snap-mandatory overflow-x-auto pb-2 scrollbar-thin">
        <div className="flex gap-4 sm:grid sm:min-w-[1100px] sm:grid-cols-5">
          {pedidoColunas.map((col) => {
            const items = pedidos.filter((p) => p.status === col);
            return (
              <div key={col} className="flex w-[85%] shrink-0 snap-center flex-col rounded-2xl bg-concrete/60 p-2.5 sm:w-auto">
                <div className="mb-2 flex items-center justify-between px-1.5 py-1">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{col}</p>
                  <span className="grid size-5 place-items-center rounded-md bg-card text-[11px] font-semibold">{items.length}</span>
                </div>
                <div className="flex flex-1 flex-col gap-2.5">
                  <AnimatePresence initial={false}>
                    {items.map((p) => (
                      <motion.button
                        key={p.id}
                        layout
                        initial={{ opacity: 0, scale: 0.96, y: 6 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.96 }}
                        onClick={() => setOpen(p)}
                        className={cn("surface surface-hover w-full p-4 text-left", highlightPedido === p.id && "ring-2 ring-primary shadow-card-hover")}
                      >
                        <div className="mb-2 flex items-center justify-between">
                          <span className="font-display text-lg font-bold">Pedido {p.numero}</span>
                          {p.novo && highlightPedido === p.id && <span className="flex items-center gap-1 rounded-md bg-primary px-1.5 py-0.5 text-[10px] font-bold uppercase text-primary-foreground"><Sparkles className="size-3" />Novo</span>}
                        </div>
                        <p className="text-sm font-medium">{p.etapa}</p>
                        <ul className="mt-2 space-y-0.5 text-xs text-muted-foreground">
                          {p.itens.slice(0, 3).map((i) => <li key={i.nome}><span className="font-medium text-foreground">{i.quantidade}</span> {i.nome}</li>)}
                          {p.itens.length > 3 && <li>+{p.itens.length - 3} itens</li>}
                        </ul>
                        <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5 text-xs">
                          <span className="flex items-center gap-1 text-muted-foreground"><CalendarDays className="size-3.5" />até {p.necessarioAte.slice(0, 5)}</span>
                          {p.valor ? <span className="font-semibold tabular-nums">{formatBRL(p.valor)}</span> : <span className="text-primary">Cotar</span>}
                        </div>
                      </motion.button>
                    ))}
                  </AnimatePresence>
                  {items.length === 0 && <div className="rounded-xl border border-dashed border-border py-8 text-center text-xs text-muted-foreground">Nenhum pedido</div>}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-3 flex items-center justify-center gap-1.5 sm:hidden">
        {pedidoColunas.map((col, i) => (
          <span key={col} className={cn("h-1.5 rounded-full transition-all", i === activeCol ? "w-5 bg-primary" : "w-1.5 bg-border")} />
        ))}
      </div>

      <Sheet open={!!current} onOpenChange={(o) => !o && setOpen(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          {current && (
            <>
              <SheetHeader>
                <div className="flex items-center gap-2"><StatusBadge status={current.status} /><span className="text-xs text-muted-foreground">Necessário até {current.necessarioAte}</span></div>
                <SheetTitle className="font-display text-2xl">Pedido {current.numero}</SheetTitle>
                <SheetDescription>{current.etapa} · Entrega prevista {current.dataPrevista}</SheetDescription>
              </SheetHeader>
              <div className="mt-6 space-y-6">
                <section>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Materiais</p>
                  <ul className="divide-y divide-line rounded-2xl border border-line">
                    {current.itens.map((i) => (
                      <li key={i.nome} className="flex items-center justify-between px-4 py-2.5 text-sm"><span>{i.nome}</span><span className="font-semibold tabular-nums">{i.quantidade}</span></li>
                    ))}
                  </ul>
                </section>
                <section>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Fornecedores</p>
                  <div className="space-y-2">
                    {current.fornecedores.map((f) => {
                      const isBest = f.nome === melhor?.nome;
                      const chosen = current.fornecedorEscolhido === f.nome;
                      return (
                        <div key={f.nome} className={cn("flex items-center justify-between rounded-2xl border border-line p-4", isBest && !current.fornecedorEscolhido && "border-primary/40 bg-primary/[0.04]", chosen && "border-success/40 bg-success/5")}>
                          <div>
                            <p className="flex items-center gap-2 text-sm font-medium">
                              {f.nome}
                              {isBest && !current.fornecedorEscolhido && <span className="rounded-md bg-primary px-1.5 py-0.5 text-[10px] font-bold uppercase text-primary-foreground">Melhor preço</span>}
                              {chosen && <span className="flex items-center gap-1 rounded-md bg-success/10 px-1.5 py-0.5 text-[10px] font-bold uppercase text-success"><Check className="size-3" />Escolhido</span>}
                            </p>
                            <p className="text-xs text-muted-foreground">Prazo de entrega: {f.prazo}</p>
                          </div>
                          <span className={cn("font-display text-xl font-bold tabular-nums", isBest && "text-primary")}>{formatBRL(f.valor)}</span>
                        </div>
                      );
                    })}
                  </div>
                </section>
                {current.valor && (
                  <div className="flex items-center justify-between rounded-2xl bg-concrete p-4">
                    <span className="text-sm text-muted-foreground">Valor do pedido</span>
                    <span className="font-display text-2xl font-bold tabular-nums">{formatBRL(current.valor)}</span>
                  </div>
                )}
                {(current.status === "Cotação" || current.status === "Necessidade identificada") && melhor && (
                  <Button className="w-full rounded-xl" onClick={() => { aprovarPedido(current.id, melhor.nome, melhor.valor); toast.success("Compra aprovada.", { description: `${melhor.nome} · ${formatBRL(melhor.valor)}` }); }}>
                    Aprovar compra com {melhor.nome} <ArrowRight />
                  </Button>
                )}
                {current.status === "Aprovado" && (
                  <Button variant="outline" className="w-full rounded-xl" onClick={() => { movePedido(current.id, "Comprado"); toast.success("Pedido marcado como comprado."); }}><Truck /> Marcar como comprado</Button>
                )}
                {current.status === "Comprado" && (
                  <Button variant="outline" className="w-full rounded-xl" onClick={() => { const n = next(current.status); if (n) movePedido(current.id, n); toast.success("Recebimento registrado no estoque."); }}><Check /> Confirmar recebimento</Button>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
