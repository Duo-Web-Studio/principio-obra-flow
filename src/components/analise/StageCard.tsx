import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatQty } from "@/data/analise-mock";
import { useAnalysis } from "@/lib/analysis-store";
import type { Stage } from "@/types/analysis";

export function StageCard({ stage, delay = 0 }: { stage: Stage; delay?: number }) {
  const [open, setOpen] = useState(false);
  const { materials, services } = useAnalysis();
  const mats = materials.filter((m) => m.stage === stage.nome);
  const servs = services.filter((s) => s.stage === stage.nome);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay, ease: "easeOut" }}
      className="surface overflow-hidden"
    >
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-4 p-4 text-left transition-colors hover:bg-concrete/40">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-concrete font-display text-base font-bold">
          {String(stage.numero).padStart(2, "0")}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-lg font-bold tracking-tight">{stage.nome}</p>
          <p className="text-xs text-muted-foreground">
            {stage.materiais} materiais · {stage.servicos} serviços · {stage.elementos} elementos
            {stage.pendencias > 0 && <span className="text-primary"> · {stage.pendencias} pendências</span>}
          </p>
        </div>
        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="overflow-hidden border-t border-line"
          >
            <div className="grid gap-5 p-4 sm:grid-cols-2">
              <div>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Materiais</h4>
                <ul className="divide-y divide-line text-sm">
                  {mats.length === 0 && <li className="py-2 text-muted-foreground">Sem materiais detalhados nesta demonstração.</li>}
                  {mats.map((m) => (
                    <li key={m.id} className="flex items-center justify-between gap-3 py-2">
                      <span className="min-w-0 truncate">{m.material}</span>
                      <span className="shrink-0 font-display text-base font-bold tabular-nums">
                        {formatQty(m.quantity)} <span className="text-xs font-medium text-muted-foreground">{m.unit}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Serviços</h4>
                <ul className="divide-y divide-line text-sm">
                  {servs.length === 0 && <li className="py-2 text-muted-foreground">Sem serviços detalhados nesta demonstração.</li>}
                  {servs.map((s) => (
                    <li key={s.id} className="flex items-center justify-between gap-3 py-2">
                      <span className="min-w-0 truncate">{s.service}</span>
                      <span className="shrink-0 font-display text-base font-bold tabular-nums">
                        {formatQty(s.quantity)} <span className="text-xs font-medium text-muted-foreground">{s.unit}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
