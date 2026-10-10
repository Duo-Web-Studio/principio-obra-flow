import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Archive, ArchiveRestore, Building2, CalendarDays, ChevronLeft, MapPin, Pencil, Ruler, UserRound } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { StatCard } from "@/components/shared/StatCard";
import { ObraGantt } from "@/components/obras/ObraGantt";
import { ObraStageList } from "@/components/obras/ObraStageList";
import { ObraFormDialog } from "@/components/obras/ObraFormDialog";
import { formatBRL } from "@/data/mock";
import { fmtDate, invalidateObras, obrasQuery, ultimaSincObraQuery, updateObra } from "@/lib/obras-api";
import { useQuery } from "@tanstack/react-query";
import { useSession } from "./route";

function AvisoSinc({ obraId }: { obraId: string }) {
  const { data } = useQuery(ultimaSincObraQuery(obraId));
  if (!data) return null;
  const r = data.resumo as { criados?: number; alterados?: number; removidos?: number; marcados?: number; materiais?: number };
  return (
    <div className="surface mb-4 flex flex-wrap items-center gap-3 p-4 text-sm">
      <p className="min-w-0 flex-1">
        Planejamento atualizado pela análise <b>{data.analises?.nome ?? ""}</b> em {new Date(data.created_at).toLocaleString("pt-BR")} — {r.criados ?? 0} serviço(s) novos, {r.alterados ?? 0} alterados, {(r.removidos ?? 0) + (r.marcados ?? 0)} removidos, {r.materiais ?? 0} materiais.
      </p>
      <Button asChild variant="outline" size="sm" className="rounded-xl"><Link to="/analise-ia/projeto/$id" params={{ id: data.analise_id }}>Ver análise</Link></Button>
    </div>
  );
}

type Tab = "visao-geral" | "etapas" | "cronograma";
const TABS: Tab[] = ["visao-geral", "etapas", "cronograma"];
const LABELS: Record<Tab, string> = { "visao-geral": "Visão geral", etapas: "Etapas e serviços", cronograma: "Cronograma" };

export const Route = createFileRoute("/_authenticated/obras/$id")({
  validateSearch: (search: Record<string, unknown>): { tab?: Tab } => {
    const t = search["tab"];
    return typeof t === "string" && TABS.includes(t as Tab) ? { tab: t as Tab } : {};
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(obrasQuery),
  head: () => ({
    meta: [
      { title: "Obra — Princípio Gestão de Obras" },
      { name: "description", content: "Detalhes da obra: etapas, serviços, cronograma e andamento." },
      { property: "og:title", content: "Obra — Princípio" },
      { property: "og:description", content: "Planejamento e execução conectados em uma única obra." },
    ],
  }),
  errorComponent: ({ error }) => <div role="alert" className="surface p-6 text-sm">{error instanceof Error ? error.message : "Erro inesperado"}</div>,
  notFoundComponent: () => <div className="surface p-6 text-sm">Obra não encontrada.</div>,
  component: Page,
});

function Page() {
  const { id } = Route.useParams();
  const { tab } = Route.useSearch();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const isAdmin = useSession().role === "admin";
  const { data: obras } = useSuspenseQuery(obrasQuery);
  const [edit, setEdit] = useState(false);
  const obra = obras.find((o) => o.id === id);
  if (!obra) {
    return (
      <div className="surface flex flex-col items-center gap-3 py-16 text-center">
        <p className="text-sm text-muted-foreground">Obra não encontrada.</p>
        <Button asChild variant="outline" className="rounded-xl"><Link to="/obras">Voltar para Obras</Link></Button>
      </div>
    );
  }
  const active = tab ?? "visao-geral";
  const servicos = obra.etapas.reduce((a, e) => a + e.servicos.length, 0);
  const dias = obra.previsao ? Math.ceil((new Date(`${obra.previsao}T00:00:00`).getTime() - Date.now()) / 86400000) : null;

  const toggleArchive = async () => {
    try {
      await updateObra(obra.id, { arquivada: !obra.arquivada });
      await invalidateObras(qc);
      toast.success(obra.arquivada ? "Obra reativada." : "Obra arquivada.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao salvar.");
    }
  };

  return (
    <div className="space-y-6">
      <Link to="/obras" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ChevronLeft className="size-4" />Obras</Link>

      <div className="surface overflow-hidden">
        <div className="grid md:grid-cols-[280px_1fr]">
          <div className="relative aspect-[16/9] bg-concrete md:aspect-auto">
            {obra.imagem ? (
              <img src={obra.imagem} alt={`Foto da obra ${obra.nome}`} className="absolute inset-0 size-full object-cover" />
            ) : (
              <div className="absolute inset-0 grid place-items-center"><Building2 className="size-10 text-muted-foreground/50" /></div>
            )}
          </div>
          <div className="p-6">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
              <div className="min-w-0">
                <h1 className="font-display text-3xl font-bold leading-none tracking-tight md:text-4xl">{obra.nome}</h1>
                <p className="mt-1.5 flex items-center gap-1 text-sm text-muted-foreground"><MapPin className="size-3.5" />{obra.local || "—"}{obra.tipo && ` · ${obra.tipo}`}</p>
              </div>
              <StatusBadge status={obra.arquivada ? "Arquivada" : obra.status} />
            </div>
            <div className="mt-5 flex items-end gap-4">
              <p className="kpi text-5xl text-primary">{obra.progresso}%</p>
              <div className="mb-1.5 flex-1">
                <div className="mb-1.5 flex justify-between text-xs text-muted-foreground"><span>concluído</span><span>previsto {obra.previsto}%</span></div>
                <ProgressBar value={obra.progresso} size="lg" />
              </div>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-4">
              <Meta icon={Ruler} label="Área construída" value={obra.area || "—"} />
              <Meta icon={CalendarDays} label="Início" value={fmtDate(obra.inicio)} />
              <Meta icon={CalendarDays} label="Previsão" value={fmtDate(obra.previsao)} />
              <Meta icon={UserRound} label="Responsável" value={obra.responsavel || "—"} />
            </div>
            {isAdmin && (
              <div className="mt-5 flex flex-wrap gap-2">
                <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setEdit(true)}><Pencil /> Editar obra</Button>
                <Button variant="ghost" size="sm" className="rounded-xl" onClick={toggleArchive}>
                  {obra.arquivada ? <><ArchiveRestore /> Reativar</> : <><Archive /> Arquivar</>}
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>

      <Tabs value={active} onValueChange={(v) => navigate({ to: ".", search: { tab: v as Tab }, replace: true })}>
        <div className="overflow-x-auto scrollbar-thin">
          <TabsList className="h-11 rounded-xl bg-card p-1">
            {TABS.map((t) => (
              <TabsTrigger key={t} value={t} className="rounded-lg px-4 data-[state=active]:bg-graphite data-[state=active]:text-primary-foreground">{LABELS[t]}</TabsTrigger>
            ))}
          </TabsList>
        </div>
        <TabsContent value="visao-geral" className="mt-5">
          <AvisoSinc obraId={obra.id} />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Custo previsto" numericValue={obra.custoPrevisto} format={formatBRL} />
            <StatCard label="Etapas" numericValue={obra.etapas.length} delay={0.05} hint={`${servicos} serviço(s)`} />
            <StatCard label="Previsto x executado" value={`${obra.previsto}% / ${obra.progresso}%`} delay={0.1} hint={obra.progresso - obra.previsto < 0 ? `${obra.progresso - obra.previsto} p.p. de atraso` : "Dentro do previsto"} />
            <StatCard label="Prazo" value={dias === null ? "—" : dias >= 0 ? `${dias} dias` : `${-dias} dias atrasada`} delay={0.15} hint={`Entrega ${fmtDate(obra.previsao)}`} />
          </div>
        </TabsContent>
        <TabsContent value="etapas" className="mt-5"><ObraStageList obra={obra} canEdit={isAdmin} /></TabsContent>
        <TabsContent value="cronograma" className="mt-5">
          <div className="surface overflow-hidden pt-4"><ObraGantt etapas={obra.etapas} obraId={obra.id} /></div>
        </TabsContent>
      </Tabs>
      <ObraFormDialog open={edit} onOpenChange={setEdit} obra={obra} />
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
