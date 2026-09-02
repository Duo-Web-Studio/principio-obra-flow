import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { motion } from "motion/react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { formatBRL, TODAY, type Etapa } from "@/data/mock";
import { cn } from "@/lib/utils";

const START = new Date(2026, 7, 1); // Ago
const END = new Date(2027, 2, 1); // fim Fev
const MESES = ["Ago", "Set", "Out", "Nov", "Dez", "Jan", "Fev"];
const total = END.getTime() - START.getTime();

const pct = (d: Date) => ((d.getTime() - START.getTime()) / total) * 100;
const fmt = (iso: string) => {
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
};

export function GanttChart({ etapas, compact = false }: { etapas: Etapa[]; compact?: boolean }) {
  const navigate = useNavigate();
  const [hover, setHover] = useState<string | null>(null);
  const todayPct = pct(TODAY);

  return (
    <div className="overflow-x-auto scrollbar-thin">
      <div className={cn(compact ? "min-w-[640px]" : "min-w-[560px] sm:min-w-[820px]")}>
        {/* header */}
        <div className={cn("grid border-b border-line", compact ? "grid-cols-[200px_1fr]" : "grid-cols-[150px_1fr] sm:grid-cols-[300px_1fr]")}>
          <div className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Etapa</div>
          <div className="relative grid grid-cols-7">
            {MESES.map((m) => (
              <div key={m} className="border-l border-line px-2 py-3 text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground">{m}</div>
            ))}
          </div>
        </div>

        <div className="relative">
          {etapas.map((e, i) => {
            const s = new Date(e.inicio);
            const f = new Date(e.fim);
            const left = Math.max(0, pct(s));
            const width = Math.min(100, pct(f)) - left;
            const done = e.status === "Concluído";
            const current = e.status === "Em andamento";
            return (
              <div
                key={e.id}
                className={cn("grid items-center border-b border-line transition-colors hover:bg-concrete/40", compact ? "grid-cols-[200px_1fr]" : "grid-cols-[150px_1fr] sm:grid-cols-[300px_1fr]")}
              >
                <button
                  onClick={() => navigate({ to: "/etapas", search: { etapa: e.id } })}
                  className="flex items-center gap-3 px-4 py-3 text-left"
                >
                  <span className="kpi w-6 text-base text-muted-foreground">{String(e.numero).padStart(2, "0")}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{e.nome}</p>
                    {!compact && <p className="hidden truncate text-xs text-muted-foreground sm:block">{e.responsavel}</p>}
                  </div>
                  {!compact && (
                    <div className="hidden w-20 sm:block">
                      <ProgressBar value={e.progresso} size="sm" tone={done ? "neutral" : "primary"} />
                      <p className="mt-1 text-right text-[11px] tabular-nums text-muted-foreground">{e.progresso}%</p>
                    </div>
                  )}
                </button>
                <div className="relative h-full min-h-[52px]">
                  <div className="absolute inset-0 grid grid-cols-7">
                    {MESES.map((m) => <div key={m} className="border-l border-line/70" />)}
                  </div>
                  <Tooltip open={hover === e.id}>
                    <TooltipTrigger asChild>
                      <motion.button
                        initial={{ scaleX: 0, opacity: 0 }}
                        animate={{ scaleX: 1, opacity: 1 }}
                        transition={{ duration: 0.5, delay: 0.05 * i, ease: [0.22, 1, 0.36, 1] }}
                        style={{ left: `${left}%`, width: `${width}%`, originX: 0 }}
                        onMouseEnter={() => setHover(e.id)}
                        onMouseLeave={() => setHover(null)}
                        onClick={() => navigate({ to: "/etapas", search: { etapa: e.id } })}
                        className={cn(
                          "absolute top-1/2 h-7 -translate-y-1/2 overflow-hidden rounded-lg transition-shadow hover:shadow-card-hover",
                          done && "bg-structural",
                          current && "bg-primary/25",
                          !done && !current && "bg-border/70",
                        )}
                        aria-label={`${e.nome}: ${fmt(e.inicio)} a ${fmt(e.fim)}`}
                      >
                        {current && <span className="absolute inset-y-0 left-0 rounded-lg bg-primary" style={{ width: `${e.progresso}%` }} />}
                        <span className={cn("absolute inset-y-0 flex items-center px-2 text-[11px] font-semibold", done ? "left-0 text-primary-foreground" : current ? "right-0 text-foreground" : "left-0 text-foreground/70")}>
                          {width > 9 ? `${e.progresso}%` : ""}
                        </span>
                      </motion.button>
                    </TooltipTrigger>
                    <TooltipContent side="top" className="rounded-xl p-3">
                      <p className="font-display text-base font-bold">{e.nome}</p>
                      <p className="text-xs text-muted-foreground">{fmt(e.inicio)} — {fmt(e.fim)}</p>
                      <p className="mt-1 text-xs"><span className="font-semibold text-primary">{e.progresso}%</span> concluído</p>
                      <p className="text-xs text-muted-foreground">Materiais previstos: {formatBRL(e.materiaisPrevistos)}</p>
                    </TooltipContent>
                  </Tooltip>
                </div>
              </div>
            );
          })}

          {/* HOJE */}
          <div
            className={cn("pointer-events-none absolute inset-y-0 z-10", compact ? "[--lw:200px]" : "[--lw:150px] sm:[--lw:300px]")}
            style={{ left: `calc(var(--lw) + (100% - var(--lw)) * ${todayPct / 100})` }}
          >
            <div className="h-full w-px bg-primary" />
            <span className="absolute -top-0 left-1/2 -translate-x-1/2 -translate-y-full rounded-md bg-primary px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-primary-foreground">HOJE</span>
          </div>
        </div>
      </div>
    </div>
  );
}
