import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarCheck2, Layers3, TrendingUp, Wallet } from "lucide-react";
import { StatCard } from "@/components/shared/StatCard";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { ObraGantt } from "@/components/obras/ObraGantt";
import { ObraSelect, pickObra } from "@/components/obras/ObraSelect";
import { formatBRL } from "@/data/mock";
import { fmtDate, obrasQuery, todayISO } from "@/lib/obras-api";
import { useSession } from "./route";
import { NoObra } from "./etapas";

export const Route = createFileRoute("/_authenticated/")({
  validateSearch: (s: Record<string, unknown>): { obra?: string } => (typeof s["obra"] === "string" ? { obra: s["obra"] } : {}),
  loader: ({ context }) => context.queryClient.ensureQueryData(obrasQuery),
  head: () => ({
    meta: [
      { title: "Visão Geral — Princípio Gestão de Obras" },
      { name: "description", content: "Acompanhe o planejamento e a execução das obras da Princípio Construtora em um só lugar." },
      { property: "og:title", content: "Visão Geral — Princípio Gestão de Obras" },
      { property: "og:description", content: "Etapas, cronograma e andamento das obras conectados." },
    ],
  }),
  errorComponent: ({ error }) => <div role="alert" className="surface p-6 text-sm">{error instanceof Error ? error.message : "Erro inesperado"}</div>,
  notFoundComponent: () => <div className="surface p-6 text-sm">Nada encontrado.</div>,
  component: Dashboard,
});

function saudacao() {
  const h = new Date().getHours();
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

function Dashboard() {
  const { obra: obraId } = Route.useSearch();
  const navigate = useNavigate();
  const session = useSession();
  const { data: obras } = useSuspenseQuery(obrasQuery);
  const obra = pickObra(obras, obraId);
  const first = session.nome.split(" ")[0];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-bold leading-none tracking-tight md:text-4xl">{saudacao()}{first ? `, ${first}` : ""}.</h1>
          <p className="mt-2 text-sm text-muted-foreground">Acompanhe o planejamento e a execução das suas obras.</p>
        </div>
        {obra && <ObraSelect obras={obras} value={obra} onChange={(id) => navigate({ to: "/", search: { obra: id } })} />}
      </div>
      {!obra ? <NoObra /> : (() => {
        const today = todayISO();
        const dias = obra.previsao ? Math.ceil((new Date(`${obra.previsao}T00:00:00`).getTime() - Date.now()) / 86400000) : null;
        const proximas = obra.etapas.filter((e) => e.status !== "Concluído").slice(0, 5);
        const atrasadas = obra.etapas.filter((e) => e.fim && e.fim < today && e.progresso < 100);
        const diff = obra.progresso - obra.previsto;
        return (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard label="Executado" numericValue={obra.progresso} format={(v) => `${Math.round(v)}%`} progress={obra.progresso} tone="primary" icon={<TrendingUp className="size-4" />} />
              <StatCard label="Previsto até hoje" numericValue={obra.previsto} format={(v) => `${Math.round(v)}%`} hint={diff < 0 ? `${diff} p.p. abaixo do previsto` : "Em dia com o planejado"} delay={0.05} icon={<CalendarCheck2 className="size-4" />} />
              <StatCard label="Prazo" value={dias === null ? "—" : dias >= 0 ? `${dias} dias` : `${-dias}d atraso`} hint={`Entrega ${fmtDate(obra.previsao)}`} delay={0.1} icon={<Layers3 className="size-4" />} />
              <StatCard label="Custo previsto" numericValue={obra.custoPrevisto} format={formatBRL} delay={0.15} icon={<Wallet className="size-4" />} />
            </div>
            <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
              <div className="surface overflow-hidden pt-4">
                <div className="flex items-center justify-between px-4 pb-3">
                  <p className="font-display text-lg font-bold">Cronograma</p>
                  <Link to="/cronograma" search={{ obra: obra.id }} className="flex items-center gap-1 text-xs font-medium text-primary">Abrir <ArrowRight className="size-3.5" /></Link>
                </div>
                {obra.etapas.length ? <ObraGantt etapas={obra.etapas} obraId={obra.id} /> : <p className="p-10 text-center text-sm text-muted-foreground">Sem etapas cadastradas.</p>}
              </div>
              <div className="space-y-5">
                <div className="surface p-5">
                  <p className="mb-3 font-display text-lg font-bold">Próximas etapas</p>
                  {!proximas.length && <p className="text-sm text-muted-foreground">Nenhuma etapa pendente.</p>}
                  <ul className="space-y-3">
                    {proximas.map((e) => (
                      <li key={e.id}>
                        <Link to="/etapas" search={{ obra: obra.id, etapa: e.id }} className="block">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-sm font-medium">{e.nome}</p>
                            <StatusBadge status={e.status} />
                          </div>
                          <p className="mb-1.5 text-xs text-muted-foreground">{fmtDate(e.inicio)} — {fmtDate(e.fim)}</p>
                          <ProgressBar value={e.progresso} size="sm" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
                {atrasadas.length > 0 && (
                  <div className="surface border-primary/30 p-5">
                    <p className="mb-2 font-display text-lg font-bold text-primary">Atenção</p>
                    <ul className="space-y-1.5 text-sm">
                      {atrasadas.map((e) => <li key={e.id}>{e.nome} — prazo {fmtDate(e.fim)}, {e.progresso}% concluída</li>)}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </>
        );
      })()}
    </div>
  );
}
