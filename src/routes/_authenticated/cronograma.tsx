import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { GanttChartSquare, List, Rows3 } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { ObraGantt } from "@/components/obras/ObraGantt";
import { ObraSelect, pickObra } from "@/components/obras/ObraSelect";
import { fmtDate, obrasQuery, todayISO } from "@/lib/obras-api";
import { cn } from "@/lib/utils";
import { NoObra } from "./etapas";

export const Route = createFileRoute("/_authenticated/cronograma")({
  validateSearch: (s: Record<string, unknown>): { obra?: string } => (typeof s["obra"] === "string" ? { obra: s["obra"] } : {}),
  loader: ({ context }) => context.queryClient.ensureQueryData(obrasQuery),
  head: () => ({
    meta: [
      { title: "Cronograma — Princípio Gestão de Obras" },
      { name: "description", content: "Cronograma físico das obras com Gantt, linha do tempo e lista de etapas." },
      { property: "og:title", content: "Cronograma — Princípio" },
      { property: "og:description", content: "Gantt das etapas da obra com a posição de hoje." },
    ],
  }),
  errorComponent: ({ error }) => <div role="alert" className="surface p-6 text-sm">{error instanceof Error ? error.message : "Erro inesperado"}</div>,
  notFoundComponent: () => <div className="surface p-6 text-sm">Nada encontrado.</div>,
  component: Page,
});

type View = "gantt" | "timeline" | "lista";

function Page() {
  const { obra: obraId } = Route.useSearch();
  const navigate = useNavigate();
  const { data: obras } = useSuspenseQuery(obrasQuery);
  const [view, setView] = useState<View>("gantt");
  const obra = pickObra(obras, obraId);
  if (!obra) return <NoObra />;
  const etapas = obra.etapas;

  return (
    <div>
      <PageHeader
        title="Cronograma"
        description={`${obra.nome} · ${fmtDate(obra.inicio)} — ${fmtDate(obra.previsao)}. As datas vêm das etapas e serviços.`}
        actions={
          <>
            <ObraSelect obras={obras} value={obra} onChange={(id) => navigate({ to: "/cronograma", search: { obra: id } })} />
            <div className="flex rounded-xl border border-line bg-card p-1">
              {([["gantt", "Gantt", GanttChartSquare], ["timeline", "Linha do tempo", Rows3], ["lista", "Lista", List]] as const).map(([v, label, Icon]) => (
                <button key={v} aria-label={label} onClick={() => setView(v)} className={cn("flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-muted-foreground transition-colors", view === v && "bg-graphite text-primary-foreground")}>
                  <Icon className="size-3.5" /> <span className="hidden sm:inline">{label}</span>
                </button>
              ))}
            </div>
          </>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-5 rounded bg-structural" />Concluída</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-5 rounded bg-primary" />Em andamento</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-5 rounded bg-border" />Futura</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-px bg-primary" />Hoje · {fmtDate(todayISO())}</span>
      </div>
      {!etapas.length ? (
        <div className="surface py-16 text-center text-sm text-muted-foreground">
          Nenhuma etapa cadastrada. <Link to="/etapas" search={{ obra: obra.id }} className="font-medium text-primary">Cadastrar etapas</Link>
        </div>
      ) : view === "gantt" ? (
        <div className="surface overflow-hidden pt-4"><ObraGantt etapas={etapas} obraId={obra.id} /></div>
      ) : view === "timeline" ? (
        <ol className="relative ml-3 border-l border-line">
          {etapas.map((e) => (
            <li key={e.id} className="mb-5 ml-5">
              <span className={cn("absolute -left-[7px] mt-1.5 size-3.5 rounded-full border-2 border-background", e.status === "Concluído" ? "bg-structural" : e.status === "Em andamento" ? "bg-primary" : "bg-border")} />
              <Link to="/etapas" search={{ obra: obra.id, etapa: e.id }} className="surface surface-hover block p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-medium">{String(e.numero).padStart(2, "0")} · {e.nome}</p>
                  <StatusBadge status={e.status} />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{fmtDate(e.inicio)} — {fmtDate(e.fim)} · {e.progresso}% (prev. {e.previsto}%)</p>
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <div className="surface divide-y divide-line">
          {etapas.map((e) => (
            <Link key={e.id} to="/etapas" search={{ obra: obra.id, etapa: e.id }} className="flex items-center gap-4 p-4 transition-colors hover:bg-concrete/40">
              <span className="kpi w-7 text-lg text-muted-foreground">{String(e.numero).padStart(2, "0")}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{e.nome}</p>
                <p className="text-xs text-muted-foreground">{fmtDate(e.inicio)} — {fmtDate(e.fim)}</p>
              </div>
              <div className="hidden w-32 sm:block"><ProgressBar value={e.progresso} size="sm" /></div>
              <StatusBadge status={e.status} />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
