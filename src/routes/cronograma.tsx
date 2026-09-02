import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Pencil, List, GanttChartSquare, Rows3 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { GanttChart } from "@/components/features/GanttChart";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { useDemo } from "@/lib/demo-store";
import { formatBRL } from "@/data/mock";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/cronograma")({
  head: () => ({
    meta: [
      { title: "Cronograma — Princípio Gestão de Obras" },
      { name: "description", content: "Cronograma físico do Residencial Aurora com Gantt, linha do tempo e lista de etapas." },
      { property: "og:title", content: "Cronograma — Princípio" },
      { property: "og:description", content: "Gantt visual das etapas da obra com a posição de hoje." },
    ],
  }),
  component: Page,
});

type View = "gantt" | "timeline" | "lista";

const fmt = (iso: string) => iso.split("-").reverse().join("/");

function Page() {
  const { etapas } = useDemo();
  const [view, setView] = useState<View>("gantt");

  return (
    <div>
      <PageHeader
        title="Cronograma"
        description="Residencial Aurora · Ago 2026 — Fev 2027. Passe o mouse sobre uma etapa para ver detalhes; clique para abrir."
        actions={
          <>
            <div className="flex rounded-xl border border-line bg-card p-1">
              {([
                ["gantt", "Gantt", GanttChartSquare],
                ["timeline", "Linha do tempo", Rows3],
                ["lista", "Lista", List],
              ] as const).map(([v, label, Icon]) => (
                <button
                  key={v}
                  aria-label={label}
                  onClick={() => setView(v)}
                  className={cn("flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-muted-foreground transition-colors", view === v && "bg-graphite text-primary-foreground")}
                >
                  <Icon className="size-3.5" /> <span className="hidden sm:inline">{label}</span>
                </button>
              ))}
            </div>
            <Button variant="outline" className="w-full rounded-xl sm:w-auto" onClick={() => toast.info("Modo de edição do cronograma", { description: "Arraste as barras para ajustar datas. (simulado na demo)" })}>
              <Pencil /> <span className="sm:hidden">Editar</span><span className="hidden sm:inline">Editar cronograma</span>
            </Button>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-5 rounded bg-structural" />Concluída</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-5 rounded bg-primary" />Em andamento</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-5 rounded bg-border" />Futura</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-px bg-primary" />Hoje · 02/12/2026</span>
      </div>

      {view === "gantt" && (
        <div className="surface overflow-hidden pt-4">
          <GanttChart etapas={etapas} />
          <p className="px-4 pb-3 text-[11px] text-muted-foreground sm:hidden">Deslize para o lado para ver os próximos meses.</p>
        </div>
      )}

      {view === "timeline" && (
        <ol className="relative ml-3 border-l border-line">
          {etapas.map((e) => (
            <li key={e.id} className="mb-6 ml-6">
              <span className={cn("absolute -left-[7px] mt-1.5 size-3.5 rounded-full border-2 border-card", e.status === "Concluído" ? "bg-structural" : e.status === "Em andamento" ? "bg-primary" : "bg-border")} />
              <Link to="/etapas" search={{ etapa: e.id }} className="surface surface-hover block p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs text-muted-foreground">{fmt(e.inicio)} — {fmt(e.fim)}</p>
                    <p className="font-display text-lg font-bold">{e.nome}</p>
                  </div>
                  <StatusBadge status={e.status} />
                </div>
                <ProgressBar value={e.progresso} className="mt-3" tone={e.status === "Concluído" ? "neutral" : "primary"} />
              </Link>
            </li>
          ))}
        </ol>
      )}

      {view === "lista" && (
        <div className="surface overflow-x-auto scrollbar-thin">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="bg-concrete/70 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <th className="px-5 py-3">Etapa</th>
                <th className="px-5 py-3">Responsável</th>
                <th className="px-5 py-3">Início</th>
                <th className="px-5 py-3">Término</th>
                <th className="px-5 py-3">Materiais</th>
                <th className="px-5 py-3 w-48">Progresso</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {etapas.map((e) => (
                <tr key={e.id} className="transition-colors hover:bg-concrete/40">
                  <td className="px-5 py-3 font-medium"><Link to="/etapas" search={{ etapa: e.id }} className="hover:text-primary">{String(e.numero).padStart(2, "0")} · {e.nome}</Link></td>
                  <td className="px-5 py-3 text-muted-foreground">{e.responsavel}</td>
                  <td className="px-5 py-3 tabular-nums">{fmt(e.inicio)}</td>
                  <td className="px-5 py-3 tabular-nums">{fmt(e.fim)}</td>
                  <td className="px-5 py-3 tabular-nums">{formatBRL(e.materiaisPrevistos)}</td>
                  <td className="px-5 py-3"><div className="flex items-center gap-2"><ProgressBar value={e.progresso} size="sm" /><span className="w-9 text-right text-xs tabular-nums">{e.progresso}%</span></div></td>
                  <td className="px-5 py-3"><StatusBadge status={e.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
