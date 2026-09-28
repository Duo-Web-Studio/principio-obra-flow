import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CalendarCheck2, ChevronDown, Package, ShoppingCart, TrendingUp, Wallet } from "lucide-react";
import { StatCard } from "@/components/shared/StatCard";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { InsightCard } from "@/components/shared/InsightCard";
import { Reveal, SectionTitle } from "@/components/shared/Reveal";
import { EvolucaoChart } from "@/components/features/EvolucaoChart";
import { AlertCard } from "@/components/features/AlertCard";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useDemo } from "@/lib/demo-store";
import { formatBRL, proximasEtapas } from "@/data/mock";

export const Route = createFileRoute("/_authenticated/")({
  head: () => ({
    meta: [
      { title: "Visão Geral — Princípio Gestão de Obras" },
      { name: "description", content: "Acompanhe o planejamento e a execução das obras da Princípio Construtora em um só lugar." },
      { property: "og:title", content: "Visão Geral — Princípio Gestão de Obras" },
      { property: "og:description", content: "Planejamento e execução de obras conectados: etapas, materiais, compras e andamento." },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { obras, obraAtual, setObraAtual } = useDemo();
  const obra = obras.find((o) => o.id === obraAtual) ?? obras[0]!;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-bold leading-none tracking-tight md:text-4xl">Bom dia, Carlos.</h1>
          <p className="mt-2 text-sm text-muted-foreground">Acompanhe o planejamento e execução das suas obras.</p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger className="flex h-10 items-center gap-2 rounded-xl border border-line bg-card px-3.5 text-sm font-medium transition-colors hover:border-border">
            <span className="size-2 rounded-full bg-primary" />
            <span className="max-w-[160px] truncate sm:max-w-none">{obra.nome}</span>
            <ChevronDown className="size-4 text-muted-foreground" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="rounded-xl">
            {obras.map((o) => (
              <DropdownMenuItem key={o.id} onClick={() => setObraAtual(o.id)} className="rounded-lg">
                {o.nome}
                <span className="ml-auto pl-4 text-xs text-muted-foreground">{o.progresso}%</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Progresso físico" numericValue={obra.progresso} format={(v) => `${Math.round(v)}%`} progress={obra.progresso} icon={<TrendingUp className="size-4" />} tone="primary" hint={<span>Previsto <b className="text-primary">{obra.previsto}%</b> · Executado <b className="text-primary-foreground">{obra.progresso}%</b></span>} />
        <StatCard label="Prazo" value={obra.progresso >= obra.previsto - 3 ? "Dentro do planejado" : "Atenção"} icon={<CalendarCheck2 className="size-4" />} hint={`Entrega prevista ${obra.previsao}`} delay={0.05} className="[&_p.kpi]:text-2xl" />
        <StatCard label="Custo previsto" numericValue={obra.custoPrevisto} format={formatBRL} icon={<Wallet className="size-4" />} hint="Orçamento executivo" delay={0.1} />
        <StatCard label="Materiais previstos" numericValue={obra.materiaisPrevistos} format={formatBRL} icon={<Package className="size-4" />} hint="35,6% do custo total" delay={0.15} />
        <StatCard label="Compras realizadas" numericValue={obra.comprasRealizadas} format={formatBRL} icon={<ShoppingCart className="size-4" />} hint={`${Math.round((obra.comprasRealizadas / Math.max(1, obra.materiaisPrevistos)) * 100)}% dos materiais previstos`} delay={0.2} />
      </div>

      <AlertCard />

      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <Reveal delay={0.3} className="surface p-5">
          <div className="mb-2 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-bold tracking-tight">Evolução física</h3>
              <p className="text-xs text-muted-foreground">Avanço acumulado mensal · Dez em previsão</p>
            </div>
            <div className="flex items-center gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-primary" />Executado</span>
              <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded border-t border-dashed border-muted-foreground" />Previsto</span>
            </div>
          </div>
          <EvolucaoChart />
          <div className="mt-2 grid grid-cols-2 gap-3 border-t border-line pt-4">
            <div>
              <div className="mb-1.5 flex justify-between text-xs"><span className="text-muted-foreground">Previsto</span><span className="font-semibold tabular-nums">{obra.previsto}%</span></div>
              <ProgressBar value={obra.previsto} tone="neutral" />
            </div>
            <div>
              <div className="mb-1.5 flex justify-between text-xs"><span className="text-muted-foreground">Executado</span><span className="font-semibold tabular-nums text-primary">{obra.progresso}%</span></div>
              <ProgressBar value={obra.progresso} />
            </div>
          </div>
        </Reveal>

        <div className="space-y-5">
          <Reveal delay={0.35} className="surface p-5">
            <SectionTitle title="Próximas etapas" action={<Link to="/cronograma" className="text-xs font-medium text-primary hover:underline">Ver cronograma</Link>} />
            <ul className="divide-y divide-line">
              {proximasEtapas.map((e) => (
                <li key={e.nome}>
                  <Link
                    to="/obras/$id/etapas/$etapaId/$servicoId"
                    params={{ id: "residencial-aurora", etapaId: e.etapaId, servicoId: e.servicoId }}
                    className="group flex items-center gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-concrete">
                      <span className="kpi text-lg text-foreground">{e.dias}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{e.nome}</p>
                      <p className="text-xs text-muted-foreground">Início em {e.dias} dias</p>
                    </div>
                    <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </li>
              ))}
            </ul>
          </Reveal>
          <Reveal delay={0.4}>
            <InsightCard />
          </Reveal>
        </div>
      </div>
    </div>
  );
}
