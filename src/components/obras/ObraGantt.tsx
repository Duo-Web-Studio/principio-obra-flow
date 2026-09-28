import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { motion } from "motion/react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { fmtDate, todayISO, type EtapaView } from "@/lib/obras-api";
import { cn } from "@/lib/utils";

const MES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const ms = (iso: string) => new Date(`${iso}T00:00:00`).getTime();

export function ObraGantt({ etapas, obraId }: { etapas: EtapaView[]; obraId: string }) {
  const navigate = useNavigate();
  const [hover, setHover] = useState<string | null>(null);
  const dated = etapas.filter((e) => e.inicio && e.fim);
  if (!dated.length) {
    return <p className="p-10 text-center text-sm text-muted-foreground">Cadastre datas nas etapas ou serviços para gerar o cronograma.</p>;
  }
  const minIso = dated.map((e) => e.inicio!).sort()[0]!;
  const maxIso = dated.map((e) => e.fim!).sort().at(-1)!;
  const start = new Date(`${minIso.slice(0, 7)}-01T00:00:00`);
  const endD = new Date(`${maxIso.slice(0, 7)}-01T00:00:00`);
  endD.setMonth(endD.getMonth() + 1);
  const months: string[] = [];
  const cur = new Date(start);
  while (cur < endD) {
    months.push(`${MES[cur.getMonth()]}${cur.getMonth() === 0 || months.length === 0 ? ` ${String(cur.getFullYear()).slice(2)}` : ""}`);
    cur.setMonth(cur.getMonth() + 1);
  }
  const total = endD.getTime() - start.getTime();
  const pct = (t: number) => ((t - start.getTime()) / total) * 100;
  const todayPct = pct(ms(todayISO()));
  const open = (id: string) => navigate({ to: "/etapas", search: { obra: obraId, etapa: id } });
  const cols = { gridTemplateColumns: `repeat(${months.length}, minmax(0, 1fr))` };

  return (
    <div className="overflow-x-auto scrollbar-thin">
      <div className="min-w-[560px] sm:min-w-[820px]" style={{ minWidth: Math.max(560, 150 + months.length * 70) }}>
        <div className="grid grid-cols-[150px_1fr] border-b border-line sm:grid-cols-[300px_1fr]">
          <div className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Etapa</div>
          <div className="grid" style={cols}>
            {months.map((m, i) => (
              <div key={i} className="border-l border-line px-1 py-3 text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground">{m}</div>
            ))}
          </div>
        </div>
        <div className="relative">
          {etapas.map((e, i) => {
            const has = e.inicio && e.fim;
            const left = has ? Math.max(0, pct(ms(e.inicio!))) : 0;
            const width = has ? Math.max(1, Math.min(100, pct(ms(e.fim!) + 86400000)) - left) : 0;
            const done = e.status === "Concluído";
            const current = e.status === "Em andamento";
            return (
              <div key={e.id} className="grid grid-cols-[150px_1fr] items-center border-b border-line transition-colors hover:bg-concrete/40 sm:grid-cols-[300px_1fr]">
                <button onClick={() => open(e.id)} className="flex items-center gap-3 px-4 py-3 text-left">
                  <span className="kpi w-6 text-base text-muted-foreground">{String(e.numero).padStart(2, "0")}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{e.nome}</p>
                    <p className="hidden truncate text-xs text-muted-foreground sm:block">{e.responsavel || "—"}</p>
                  </div>
                  <div className="hidden w-20 sm:block">
                    <ProgressBar value={e.progresso} size="sm" tone={done ? "neutral" : "primary"} />
                    <p className="mt-1 text-right text-[11px] tabular-nums text-muted-foreground">{e.progresso}%</p>
                  </div>
                </button>
                <div className="relative h-full min-h-[52px]">
                  <div className="absolute inset-0 grid" style={cols}>
                    {months.map((_, k) => <div key={k} className="border-l border-line/70" />)}
                  </div>
                  {has && (
                    <Tooltip open={hover === e.id}>
                      <TooltipTrigger asChild>
                        <motion.button
                          initial={{ scaleX: 0, opacity: 0 }}
                          animate={{ scaleX: 1, opacity: 1 }}
                          transition={{ duration: 0.5, delay: 0.05 * i, ease: [0.22, 1, 0.36, 1] }}
                          style={{ left: `${left}%`, width: `${width}%`, originX: 0 }}
                          onMouseEnter={() => setHover(e.id)}
                          onMouseLeave={() => setHover(null)}
                          onClick={() => open(e.id)}
                          className={cn(
                            "absolute top-1/2 h-7 -translate-y-1/2 overflow-hidden rounded-lg transition-shadow hover:shadow-card-hover",
                            done && "bg-structural",
                            current && "bg-primary/25",
                            !done && !current && "bg-border/70",
                          )}
                          aria-label={`${e.nome}: ${fmtDate(e.inicio)} a ${fmtDate(e.fim)}`}
                        >
                          {current && <span className="absolute inset-y-0 left-0 rounded-lg bg-primary" style={{ width: `${e.progresso}%` }} />}
                          <span className={cn("absolute inset-y-0 flex items-center px-2 text-[11px] font-semibold", done ? "left-0 text-primary-foreground" : current ? "right-0 text-foreground" : "left-0 text-foreground/70")}>
                            {width > 9 ? `${e.progresso}%` : ""}
                          </span>
                        </motion.button>
                      </TooltipTrigger>
                      <TooltipContent side="top" className="rounded-xl p-3">
                        <p className="font-display text-base font-bold">{e.nome}</p>
                        <p className="text-xs text-muted-foreground">{fmtDate(e.inicio)} — {fmtDate(e.fim)}</p>
                        <p className="mt-1 text-xs"><span className="font-semibold text-primary">{e.progresso}%</span> concluído · previsto {e.previsto}%</p>
                      </TooltipContent>
                    </Tooltip>
                  )}
                </div>
              </div>
            );
          })}
          {todayPct >= 0 && todayPct <= 100 && (
            <div className="pointer-events-none absolute inset-y-0 z-10 [--lw:150px] sm:[--lw:300px]" style={{ left: `calc(var(--lw) + (100% - var(--lw)) * ${todayPct / 100})` }}>
              <div className="h-full w-px bg-primary" />
              <span className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-full rounded-md bg-primary px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-primary-foreground">HOJE</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
