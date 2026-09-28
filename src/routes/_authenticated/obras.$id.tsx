import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, MapPin, Ruler, CalendarDays, UserRound } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { StatCard } from "@/components/shared/StatCard";
import { InsightCard } from "@/components/shared/InsightCard";
import { GanttChart } from "@/components/features/GanttChart";
import { StageList } from "@/components/features/StageList";
import { ProjetosPanel } from "@/components/features/ProjetosPanel";
import { MateriaisPanel } from "@/components/features/MateriaisPanel";
import { ComprasBoard } from "@/components/features/ComprasBoard";
import { AlertCard } from "@/components/features/AlertCard";
import { useDemo } from "@/lib/demo-store";
import { formatBRL, obras as obrasSeed } from "@/data/mock";

type Tab = "visao-geral" | "projetos" | "etapas" | "cronograma" | "materiais" | "compras";
const TABS: Tab[] = ["visao-geral", "projetos", "etapas", "cronograma", "materiais", "compras"];
const LABELS: Record<Tab, string> = { "visao-geral": "Visão geral", projetos: "Projetos", etapas: "Etapas", cronograma: "Cronograma", materiais: "Materiais", compras: "Compras" };

export const Route = createFileRoute("/_authenticated/obras/$id")({
  validateSearch: (search: Record<string, unknown>): { tab?: Tab } => {
    const t = search["tab"];
    return typeof t === "string" && TABS.includes(t as Tab) ? { tab: t as Tab } : {};
  },
  loader: ({ params }) => {
    const obra = obrasSeed.find((o) => o.id === params.id);
    return { nome: obra?.nome ?? "Obra", local: obra?.local ?? "" };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.nome ?? "Obra"} — Princípio Gestão de Obras` },
      { name: "description", content: `Detalhes da obra ${loaderData?.nome ?? ""} em ${loaderData?.local ?? ""}: projetos, etapas, cronograma, materiais e compras.` },
      { property: "og:title", content: `${loaderData?.nome ?? "Obra"} — Princípio` },
      { property: "og:description", content: "Planejamento e execução conectados em uma única obra." },
    ],
  }),
  component: Page,
});

function Page() {
  const { id } = Route.useParams();
  const { tab } = Route.useSearch();
  const navigate = useNavigate();
  const { obras, etapas } = useDemo();
  const obra = obras.find((o) => o.id === id);
  if (!obra) throw notFound();
  const active = tab ?? "visao-geral";
  const isAurora = obra.id === "residencial-aurora";

  return (
    <div className="space-y-6">
      <Link to="/obras" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ChevronLeft className="size-4" />Obras</Link>

      <div className="surface overflow-hidden">
        <div className="grid md:grid-cols-[280px_1fr]">
          <div className="relative aspect-[16/9] md:aspect-auto">
            <img src={obra.imagem} alt={`Foto da obra ${obra.nome}`} width={1024} height={640} className="absolute inset-0 size-full object-cover" />
          </div>
          <div className="p-6">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
              <div className="min-w-0">
                <h1 className="font-display text-3xl font-bold leading-none tracking-tight md:text-4xl">{obra.nome}</h1>
                <p className="mt-1.5 flex items-center gap-1 text-sm text-muted-foreground"><MapPin className="size-3.5" />{obra.local} · {obra.tipo}</p>
              </div>
              <StatusBadge status={obra.status} />
            </div>
            <div className="mt-5 flex items-end gap-4">
              <p className="kpi text-5xl text-primary">{obra.progresso}%</p>
              <div className="mb-1.5 flex-1">
                <div className="mb-1.5 flex justify-between text-xs text-muted-foreground"><span>concluído</span><span>previsto {obra.previsto}%</span></div>
                <ProgressBar value={obra.progresso} size="lg" />
              </div>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-4">
              <Meta icon={Ruler} label="Área construída" value={obra.area} />
              <Meta icon={CalendarDays} label="Início" value={obra.inicio} />
              <Meta icon={CalendarDays} label="Previsão" value={obra.previsao} />
              <Meta icon={UserRound} label="Responsável" value={obra.responsavel} />
            </div>
          </div>
        </div>
      </div>

      <Tabs value={active} onValueChange={(v) => navigate({ to: ".", params: { id }, search: { tab: v as Tab }, replace: true })}>
        <div className="overflow-x-auto scrollbar-thin">
          <TabsList className="h-11 rounded-xl bg-card p-1">
            {TABS.map((t) => (
              <TabsTrigger key={t} value={t} className="rounded-lg px-4 data-[state=active]:bg-graphite data-[state=active]:text-primary-foreground">{LABELS[t]}</TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent value="visao-geral" className="mt-5 space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Custo previsto" numericValue={obra.custoPrevisto} format={formatBRL} />
            <StatCard label="Materiais previstos" numericValue={obra.materiaisPrevistos} format={formatBRL} delay={0.05} />
            <StatCard label="Compras realizadas" numericValue={obra.comprasRealizadas} format={formatBRL} delay={0.1} />
          </div>
          {isAurora ? (
            <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
              <AlertCard />
              <InsightCard />
            </div>
          ) : (
            <div className="surface p-10 text-center text-sm text-muted-foreground">Sem alertas pendentes para esta obra.</div>
          )}
        </TabsContent>

        <TabsContent value="projetos" className="mt-5"><ProjetosPanel /></TabsContent>
        <TabsContent value="etapas" className="mt-5">{isAurora ? <StageList obraId={obra.id} /> : <Empty text="Esta obra ainda não possui etapas cadastradas." />}</TabsContent>
        <TabsContent value="cronograma" className="mt-5">
          {isAurora ? (
            <div className="surface overflow-hidden pt-4"><GanttChart etapas={etapas} /></div>
          ) : <Empty text="Cronograma será gerado após o cadastro das etapas." />}
        </TabsContent>
        <TabsContent value="materiais" className="mt-5">{isAurora ? <MateriaisPanel embedded /> : <Empty text="Nenhum material planejado ainda." />}</TabsContent>
        <TabsContent value="compras" className="mt-5">{isAurora ? <ComprasBoard /> : <Empty text="Nenhuma compra registrada." />}</TabsContent>
      </Tabs>
    </div>
  );
}

function Meta({ icon: Icon, label, value }: { icon: typeof Ruler; label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="flex items-center gap-1 text-[11px] uppercase tracking-wider text-muted-foreground"><Icon className="size-3" />{label}</p>
      <p className="truncate font-medium">{value}</p>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="surface flex flex-col items-center justify-center gap-3 py-16 text-center">
      <p className="text-sm text-muted-foreground">{text}</p>
      <Button asChild variant="outline" className="rounded-xl"><Link to="/obras/$id" params={{ id: "residencial-aurora" }}>Ver Residencial Aurora</Link></Button>
    </div>
  );
}
