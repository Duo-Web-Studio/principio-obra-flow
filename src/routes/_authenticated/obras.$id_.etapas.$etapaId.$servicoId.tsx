import { useEffect, useState } from "react";
import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { ArrowRight, CalendarDays, Check, ChevronLeft, Clock3, Package, Ruler, ShoppingCart, Users, Warehouse } from "lucide-react";
import { motion } from "motion/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { MaterialTable } from "@/components/shared/MaterialTable";
import { Reveal } from "@/components/shared/Reveal";
import { useDemo } from "@/lib/demo-store";
import { etapas as etapasSeed, materiaisAlvenaria2, obras as obrasSeed } from "@/data/mock";
import { cn } from "@/lib/utils";

type Tab = "resumo" | "materiais" | "execucao";
const TABS: Tab[] = ["resumo", "materiais", "execucao"];

export const Route = createFileRoute("/_authenticated/obras/$id_/etapas/$etapaId/$servicoId")({
  validateSearch: (search: Record<string, unknown>): { tab?: Tab } => {
    const t = search["tab"];
    return typeof t === "string" && TABS.includes(t as Tab) ? { tab: t as Tab } : {};
  },
  loader: ({ params }) => {
    const etapa = etapasSeed.find((e) => e.id === params.etapaId);
    const servico = etapa?.servicos.find((s) => s.id === params.servicoId);
    const obra = obrasSeed.find((o) => o.id === params.id);
    if (!etapa || !servico || !obra) throw notFound();
    return { titulo: `${etapa.nome} — ${servico.nome.replace(etapa.nome, "").trim()}` };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.titulo ?? "Serviço"} — Princípio` },
      { name: "description", content: "Detalhe do serviço: planejamento, materiais necessários, estoque e necessidade de compra." },
      { property: "og:title", content: `${loaderData?.titulo ?? "Serviço"} — Princípio` },
      { property: "og:description", content: "Materiais, estoque e necessidade de compra conectados ao cronograma." },
    ],
  }),
  notFoundComponent: () => (
    <div className="surface p-10 text-center">
      <p className="font-display text-2xl font-bold">Serviço não encontrado</p>
      <Button asChild variant="outline" className="mt-4 rounded-xl"><Link to="/etapas">Voltar para etapas</Link></Button>
    </div>
  ),
  component: Page,
});

const genericMateriais = [
  { material: "Material principal", previsto: "—", disponivel: "—", necessidade: "—", quantidadeNum: 0, disponivelNum: 0 },
];

function Page() {
  const { id, etapaId, servicoId } = Route.useParams();
  const { tab } = Route.useSearch();
  const navigate = useNavigate();
  const { etapas, createPedidoFromAlvenaria } = useDemo();
  const etapa = etapas.find((e) => e.id === etapaId) ?? etapasSeed.find((e) => e.id === etapaId)!;
  const servico = etapa.servicos.find((s) => s.id === servicoId) ?? etapa.servicos[0]!;
  const isAlv2 = servicoId === "alv-2";
  const materiais = isAlv2 ? materiaisAlvenaria2 : genericMateriais;
  const [step, setStep] = useState(0); // progressive reveal: 0 loading, 1 necessários, 2 estoque, 3 necessidade
  const [creating, setCreating] = useState(false);
  const activeTab = tab ?? "resumo";

  useEffect(() => {
    if (activeTab !== "materiais") return;
    setStep(0);
    const t1 = setTimeout(() => setStep(1), 500);
    const t2 = setTimeout(() => setStep(2), 1100);
    const t3 = setTimeout(() => setStep(3), 1700);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  }, [activeTab]);

  const planejarCompra = () => {
    setCreating(true);
    setTimeout(() => {
      createPedidoFromAlvenaria();
      toast.success("Solicitação de compra criada.", { description: "Pedido #024 · 4 materiais · Alvenaria 2º pavimento" });
      setTimeout(() => navigate({ to: "/compras" }), 500);
    }, 900);
  };

  const custo = isAlv2 ? "R$ 16.840" : "R$ —";
  const disponibilidade = isAlv2 ? 68 : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link to="/obras/$id" params={{ id }} className="flex items-center gap-1 hover:text-foreground"><ChevronLeft className="size-4" />Residencial Aurora</Link>
        <span>/</span>
        <Link to="/etapas" search={{ etapa: etapa.id }} className="hover:text-foreground">{etapa.nome}</Link>
        <span>/</span>
        <span className="text-foreground">{servico.nome}</span>
      </div>

      <div className="surface p-6">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">Etapa {String(etapa.numero).padStart(2, "0")} · {etapa.nome}</p>
            <h1 className="mt-1 font-display text-3xl font-bold leading-none tracking-tight md:text-4xl">
              {etapa.nome} — {servico.nome.replace(etapa.nome, "").trim() || servico.nome}
            </h1>
          </div>
          <StatusBadge status={servico.status} className="shrink-0" />
        </div>
        <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-5">
          <Info icon={CalendarDays} label="Início" value={servico.inicio} />
          <Info icon={CalendarDays} label="Término" value={servico.fim} />
          <Info icon={Clock3} label="Duração" value={isAlv2 ? "12 dias" : "—"} />
          <Info icon={Ruler} label="Quantidade" value={servico.quantidade} />
          <Info icon={Users} label="Responsável" value={servico.responsavel} />
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={(v) => navigate({ to: ".", params: { id, etapaId, servicoId }, search: { tab: v as "resumo" }, replace: true })}>
        <TabsList className="h-11 rounded-xl bg-card p-1">
          <TabsTrigger value="resumo" className="rounded-lg px-4 data-[state=active]:bg-graphite data-[state=active]:text-primary-foreground">Resumo</TabsTrigger>
          <TabsTrigger value="materiais" className="rounded-lg px-4 data-[state=active]:bg-graphite data-[state=active]:text-primary-foreground">Materiais</TabsTrigger>
          <TabsTrigger value="execucao" className="rounded-lg px-4 data-[state=active]:bg-graphite data-[state=active]:text-primary-foreground">Execução</TabsTrigger>
        </TabsList>

        <TabsContent value="resumo" className="mt-4">
          <div className="grid gap-5 lg:grid-cols-3">
            <Reveal className="surface p-5 lg:col-span-2">
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">O que o sistema já sabe</p>
              <ol className="relative ml-2 space-y-4 border-l border-line pl-5">
                {[
                  ["Cronograma", `Serviço planejado para ${servico.inicio} a ${servico.fim}.`],
                  ["Quantitativo", `${servico.quantidade} identificados no projeto arquitetônico.`],
                  ["Materiais", isAlv2 ? "4 materiais relacionados, com quantitativos calculados automaticamente." : "Materiais relacionados ao serviço."],
                  ["Estoque", isAlv2 ? "68% dos materiais necessários já estão disponíveis no canteiro." : "Estoque comparado com o quantitativo."],
                  ["Compra", isAlv2 ? "Necessidade de compra identificada para 4 itens." : "Necessidade de compra calculada."],
                ].map(([t, d], i) => (
                  <li key={t}>
                    <span className={cn("absolute -left-[5px] mt-1.5 size-2.5 rounded-full", i < 3 ? "bg-structural" : "bg-primary")} />
                    <p className="text-sm font-semibold">{t}</p>
                    <p className="text-sm text-muted-foreground">{d}</p>
                  </li>
                ))}
              </ol>
              <Button className="mt-5 rounded-xl" onClick={() => navigate({ to: ".", params: { id, etapaId, servicoId }, search: { tab: "materiais" } })}>
                Ver materiais da etapa <ArrowRight />
              </Button>
            </Reveal>
            <Reveal delay={0.1} className="surface p-5">
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Progresso</p>
              <p className="kpi text-5xl">{servico.progresso}%</p>
              <ProgressBar value={servico.progresso} className="mt-3" size="lg" />
              <div className="mt-5 space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Custo estimado de materiais</span><span className="font-semibold">{custo}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Materiais disponíveis</span><span className="font-semibold">{disponibilidade}%</span></div>
              </div>
            </Reveal>
          </div>
        </TabsContent>

        <TabsContent value="materiais" className="mt-4">
          <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
            <div className="surface p-5">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-display text-xl font-bold">Materiais da etapa</h3>
                <span className="text-xs text-muted-foreground">Quantitativo calculado a partir do projeto</span>
              </div>

              <StepRow icon={Package} label="Materiais necessários" done={step >= 1} active={step === 0} />
              <StepRow icon={Warehouse} label="Comparando com o estoque do canteiro" done={step >= 2} active={step === 1} />
              <StepRow icon={ShoppingCart} label="Calculando necessidade de compra" done={step >= 3} active={step === 2} last />

              {step === 0 ? (
                <div className="mt-4 space-y-2">
                  <Skeleton className="h-10 rounded-xl" />
                  <Skeleton className="h-10 rounded-xl" />
                  <Skeleton className="h-10 rounded-xl" />
                </div>
              ) : (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-4">
                  <MaterialTable rows={materiais.map((m) => ({ ...m, disponivel: step >= 2 ? m.disponivel : "…", necessidade: step >= 3 ? m.necessidade : "…" }))} reveal />
                </motion.div>
              )}
            </div>

            <div className="space-y-4">
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: step >= 3 ? 1 : 0.4, y: 0 }} className="surface p-5">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Custo estimado dos materiais</p>
                <p className="kpi mt-2 text-4xl">{custo}</p>
                <p className="mt-1 text-xs text-muted-foreground">Base: preço médio das últimas compras</p>
                <div className="mt-4 border-t border-line pt-4">
                  <div className="mb-1.5 flex justify-between text-xs"><span className="text-muted-foreground">Disponível no canteiro</span><span className="font-semibold">{disponibilidade}%</span></div>
                  <ProgressBar value={step >= 2 ? disponibilidade : 0} />
                </div>
              </motion.div>
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: step >= 3 ? 1 : 0, y: step >= 3 ? 0 : 8 }} transition={{ duration: 0.3 }} className="surface border-primary/30 bg-primary/[0.04] p-5">
                <p className="font-display text-lg font-bold leading-tight">Necessidade de compra identificada</p>
                <p className="mt-1 text-sm text-muted-foreground">{isAlv2 ? "4 materiais precisam ser comprados até 07/12 para não atrasar o início da etapa." : "Nenhuma necessidade pendente."}</p>
                <Button className="mt-4 w-full rounded-xl" onClick={planejarCompra} disabled={creating || !isAlv2}>
                  {creating ? "Criando solicitação..." : <>Planejar compra <ArrowRight /></>}
                </Button>
              </motion.div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="execucao" className="mt-4">
          <div className="surface p-5">
            <h3 className="font-display text-xl font-bold">Execução</h3>
            {servico.progresso === 0 ? (
              <div className="mt-4 rounded-2xl border border-dashed border-border py-12 text-center">
                <p className="font-medium">Serviço ainda não iniciado</p>
                <p className="mt-1 text-sm text-muted-foreground">Os registros de andamento e fotos aparecerão aqui assim que a equipe iniciar.</p>
                <Button asChild variant="outline" className="mt-4 rounded-xl"><Link to="/acompanhamento">Ir para acompanhamento</Link></Button>
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-line">
                {[["01/12/2026", `Andamento atualizado para ${servico.progresso}%`, "Carlos Mendes"], ["28/11/2026", "Início do serviço registrado", servico.responsavel]].map(([d, t, a]) => (
                  <li key={d} className="flex items-center gap-4 py-3">
                    <span className="grid size-8 place-items-center rounded-full bg-success/10 text-success"><Check className="size-4" /></span>
                    <div className="flex-1"><p className="text-sm font-medium">{t}</p><p className="text-xs text-muted-foreground">{a}</p></div>
                    <span className="text-xs tabular-nums text-muted-foreground">{d}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Info({ icon: Icon, label, value }: { icon: typeof CalendarDays; label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-line p-3.5">
      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"><Icon className="size-3.5" />{label}</p>
      <p className="mt-1.5 truncate font-display text-lg font-bold leading-none">{value}</p>
    </div>
  );
}

function StepRow({ icon: Icon, label, done, active, last }: { icon: typeof Package; label: string; done: boolean; active: boolean; last?: boolean }) {
  return (
    <div className={cn("flex items-center gap-3 py-2 text-sm", !last && "border-b border-line")}>
      <span className={cn("grid size-7 place-items-center rounded-lg transition-colors", done ? "bg-success/10 text-success" : active ? "bg-primary/10 text-primary" : "bg-concrete text-muted-foreground")}>
        {done ? <Check className="size-3.5" /> : <Icon className={cn("size-3.5", active && "animate-pulse")} />}
      </span>
      <span className={cn(done ? "text-foreground" : "text-muted-foreground")}>{label}</span>
      {active && <span className="ml-auto text-xs text-primary">Analisando…</span>}
    </div>
  );
}
