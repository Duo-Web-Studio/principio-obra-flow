import { useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarDays, Clock3, Package, Plus, Ruler, ShoppingCart, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { Reveal } from "@/components/shared/Reveal";
import { PurchaseStatusBadge } from "@/components/compras/PurchaseStatusBadge";
import { NewPurchaseSheet } from "@/components/compras/NewPurchaseSheet";
import { MaterialDialog } from "@/components/obras/LevantamentoMateriais";
import { ConsumoServico } from "@/components/obras/ConsumoServico";
import { useSession } from "./route";
import { formatBRL } from "@/data/mock";
import { fmtDate, materiaisObraQuery, movimentosObraQuery, obrasQuery, todayISO } from "@/lib/obras-api";
import { chaveMaterial, planejarMateriais } from "@/lib/estoque";
import { useCompras } from "@/lib/compras-store";
import { cn } from "@/lib/utils";
import type { PurchaseStatus } from "@/types/compras";

type Tab = "resumo" | "materiais" | "consumo" | "execucao";
const TABS: Tab[] = ["resumo", "materiais", "consumo", "execucao"];

export const Route = createFileRoute("/_authenticated/obras/$id_/etapas/$etapaId/$servicoId")({
  validateSearch: (search: Record<string, unknown>): { tab?: Tab } => {
    const t = search["tab"];
    return typeof t === "string" && TABS.includes(t as Tab) ? { tab: t as Tab } : {};
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(obrasQuery),
  head: () => ({
    meta: [
      { title: "Serviço — Princípio" },
      { name: "description", content: "Detalhe do serviço: planejamento, materiais necessários, estoque e necessidade de compra." },
      { property: "og:title", content: "Serviço — Princípio" },
      { property: "og:description", content: "Materiais, estoque e necessidade de compra conectados ao cronograma." },
    ],
  }),
  component: Page,
});

const num = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const SOLICITADA: PurchaseStatus = "Solicitada";

function Page() {
  const { id, etapaId, servicoId } = Route.useParams();
  const { tab } = Route.useSearch();
  const navigate = useNavigate();
  const { data: obras } = useSuspenseQuery(obrasQuery);
  const obra = obras.find((o) => o.id === id);
  const etapa = obra?.etapas.find((e) => e.id === etapaId);
  const servico = etapa?.servicos.find((s) => s.id === servicoId);
  const { data: previstos = [] } = useQuery({ ...materiaisObraQuery(id), enabled: !!obra });
  const { data: movimentos = [] } = useQuery({ ...movimentosObraQuery(id), enabled: !!obra });
  const { purchases, items, supplierName } = useCompras();
  const [planejar, setPlanejar] = useState(false);
  const [novoMaterial, setNovoMaterial] = useState(false);
  const isAdmin = useSession().role === "admin";
  const activeTab = tab ?? "resumo";

  // Materiais previstos da etapa x estoque da obra (saldo derivado) x preço da última compra do mesmo item.
  const materiais = useMemo(() => {
    const estoque = new Map(planejarMateriais([], movimentos, todayISO()).map((l) => [l.chave, Math.max(0, l.estoque)]));
    const preco = new Map<string, number>();
    for (const i of [...items].reverse()) preco.set(chaveMaterial(i.description, i.unit), i.unitPrice);
    const porChave = new Map<string, { material: string; unidade: string; previsto: number; comprarAte: string | null }>();
    for (const p of previstos.filter((x) => x.etapa_id === etapaId)) {
      const k = chaveMaterial(p.material, p.unidade);
      const atual = porChave.get(k) ?? { material: p.material.trim(), unidade: p.unidade.trim(), previsto: 0, comprarAte: null };
      atual.previsto += Number(p.quantidade) || 0;
      if (p.comprar_ate && (!atual.comprarAte || p.comprar_ate < atual.comprarAte)) atual.comprarAte = p.comprar_ate;
      porChave.set(k, atual);
    }
    return [...porChave.entries()].map(([k, m]) => {
      const disponivel = Math.min(estoque.get(k) ?? 0, m.previsto);
      const necessidade = Math.max(0, Math.round((m.previsto - disponivel) * 100) / 100);
      return { ...m, disponivel, necessidade, preco: preco.get(k) };
    });
  }, [previstos, movimentos, items, etapaId]);

  if (!obra || !etapa || !servico) {
    return (
      <div className="surface p-10 text-center">
        <p className="font-display text-2xl font-bold">Serviço não encontrado</p>
        <Button asChild variant="outline" className="mt-4 rounded-xl"><Link to="/etapas">Voltar para etapas</Link></Button>
      </div>
    );
  }

  const comprasEtapa = purchases.filter((p) => p.etapaId === etapa.id);
  const aComprar = materiais.filter((m) => m.necessidade > 0);
  const totalPrevisto = materiais.reduce((s, m) => s + m.previsto, 0);
  const disponibilidade = totalPrevisto ? Math.round((materiais.reduce((s, m) => s + m.disponivel, 0) / totalPrevisto) * 100) : 0;
  const comPreco = materiais.filter((m) => m.preco !== undefined);
  const custo = comPreco.reduce((s, m) => s + m.previsto * (m.preco ?? 0), 0);
  const duracao = servico.inicio && servico.fim ? Math.round((Date.parse(servico.fim) - Date.parse(servico.inicio)) / 86_400_000) + 1 : null;
  const proximaCompra = aComprar.map((m) => m.comprarAte).filter(Boolean).sort()[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <Link to="/obras/$id" params={{ id }} search={{ tab: "etapas" }} className="hover:text-foreground">{obra.nome}</Link>
        <span>/</span>
        <Link to="/etapas" search={{ obra: obra.id, etapa: etapa.id }} className="hover:text-foreground">{etapa.nome}</Link>
        <span>/</span>
        <span className="text-foreground">{servico.nome}</span>
      </div>

      <div className="surface p-6">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">Etapa {String(etapa.numero).padStart(2, "0")} · {etapa.nome}</p>
            <h1 className="mt-1 font-display text-3xl font-bold leading-none tracking-tight md:text-4xl">{servico.nome}</h1>
          </div>
          <StatusBadge status={servico.status} className="shrink-0" />
        </div>
        <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-5">
          <Info icon={CalendarDays} label="Início" value={fmtDate(servico.inicio)} />
          <Info icon={CalendarDays} label="Término" value={fmtDate(servico.fim)} />
          <Info icon={Clock3} label="Duração" value={duracao ? `${duracao} dia(s)` : "—"} />
          <Info icon={Ruler} label="Quantidade" value={servico.quantidade || "—"} />
          <Info icon={Users} label="Responsável" value={servico.responsavel || "—"} />
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={(v) => navigate({ to: ".", params: { id, etapaId, servicoId }, search: { tab: v as Tab }, replace: true })}>
        <TabsList className="h-11 max-w-full overflow-x-auto rounded-xl bg-card p-1">
          <TabsTrigger value="resumo" className="rounded-lg px-4 data-[state=active]:bg-graphite data-[state=active]:text-primary-foreground">Resumo</TabsTrigger>
          <TabsTrigger value="materiais" className="rounded-lg px-4 data-[state=active]:bg-graphite data-[state=active]:text-primary-foreground">Materiais</TabsTrigger>
          <TabsTrigger value="consumo" className="rounded-lg px-4 data-[state=active]:bg-graphite data-[state=active]:text-primary-foreground">Materiais utilizados</TabsTrigger>
          <TabsTrigger value="execucao" className="rounded-lg px-4 data-[state=active]:bg-graphite data-[state=active]:text-primary-foreground">Execução</TabsTrigger>
        </TabsList>

        <TabsContent value="resumo" className="mt-4">
          <div className="grid gap-5 lg:grid-cols-3">
            <Reveal className="surface p-5 lg:col-span-2">
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">O que o sistema já sabe</p>
              <ol className="relative ml-2 space-y-4 border-l border-line pl-5">
                {[
                  ["Cronograma", servico.inicio || servico.fim ? `Serviço planejado de ${fmtDate(servico.inicio)} a ${fmtDate(servico.fim)}.` : "Serviço ainda sem datas no cronograma."],
                  ["Quantitativo", servico.quantidade ? `${servico.quantidade} previstos para o serviço.` : "Quantidade ainda não informada."],
                  ["Materiais", materiais.length ? `${materiais.length} material(is) previsto(s) para a etapa ${etapa.nome}.` : "Nenhum material previsto para a etapa: faça o levantamento manual ou use a análise de projetos."],
                  ["Estoque", materiais.length ? `${disponibilidade}% dos materiais previstos já estão no canteiro.` : "Sem comparação com o estoque."],
                  ["Compra", aComprar.length ? `Necessidade de compra para ${aComprar.length} item(ns)${proximaCompra ? `, comprar até ${fmtDate(proximaCompra)}` : ""}.` : comprasEtapa.length ? `${comprasEtapa.length} compra(s) vinculada(s) à etapa.` : "Nenhuma necessidade de compra pendente."],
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
                <div className="flex justify-between gap-3"><span className="text-muted-foreground">Custo estimado de materiais</span><span className="font-semibold">{comPreco.length ? formatBRL(custo) : "—"}</span></div>
                <div className="flex justify-between gap-3"><span className="text-muted-foreground">Materiais disponíveis</span><span className="font-semibold">{materiais.length ? `${disponibilidade}%` : "—"}</span></div>
              </div>
            </Reveal>
          </div>
        </TabsContent>

        <TabsContent value="materiais" className="mt-4">
          <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
            <div className="surface p-5">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h3 className="font-display text-xl font-bold">Materiais da etapa</h3>
                {isAdmin ? (
                  <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setNovoMaterial(true)}><Plus /> Adicionar material</Button>
                ) : (
                  <span className="text-xs text-muted-foreground">Previsto x estoque do canteiro</span>
                )}
              </div>
              {materiais.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border py-10 text-center text-sm text-muted-foreground">
                  Nenhum material previsto para esta etapa. Faça o levantamento manual em "Adicionar material" ou vincule uma análise de projetos à obra.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-line">
                  <table className="w-full min-w-[520px] text-sm">
                    <thead>
                      <tr className="bg-concrete/70 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        <th className="px-4 py-3">Material</th>
                        <th className="px-4 py-3">Previsto</th>
                        <th className="px-4 py-3">Disponível</th>
                        <th className="px-4 py-3">Necessidade</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {materiais.map((m) => (
                        <tr key={m.material + m.unidade} className="bg-card">
                          <td className="px-4 py-3 font-medium">{m.material}</td>
                          <td className="px-4 py-3 tabular-nums">{num(m.previsto)} {m.unidade}</td>
                          <td className="px-4 py-3 tabular-nums text-muted-foreground">{num(m.disponivel)} {m.unidade}</td>
                          <td className="px-4 py-3">
                            <span className={cn("inline-flex rounded-lg px-2 py-1 font-display text-base font-bold tabular-nums", m.necessidade > 0 ? "bg-primary/10 text-primary" : "bg-success/10 text-success")}>
                              {num(m.necessidade)} {m.unidade}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="space-y-4">
              <div className="surface p-5">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Custo estimado dos materiais</p>
                <p className="kpi mt-2 text-4xl">{comPreco.length ? formatBRL(custo) : "—"}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {comPreco.length ? `Base: preço da última compra de ${comPreco.length} de ${materiais.length} material(is)` : "Sem compras anteriores destes materiais para estimar preço"}
                </p>
                <div className="mt-4 border-t border-line pt-4">
                  <div className="mb-1.5 flex justify-between text-xs"><span className="text-muted-foreground">Disponível no canteiro</span><span className="font-semibold">{disponibilidade}%</span></div>
                  <ProgressBar value={disponibilidade} />
                </div>
              </div>
              <div className={cn("surface p-5", aComprar.length > 0 && "border-primary/30 bg-primary/[0.04]")}>
                <p className="font-display text-lg font-bold leading-tight">{aComprar.length ? "Necessidade de compra identificada" : "Sem necessidade de compra"}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {aComprar.length ? `${aComprar.length} material(is) precisam ser comprados${proximaCompra ? ` até ${fmtDate(proximaCompra)}` : ""}.` : "O estoque atende os materiais previstos da etapa."}
                </p>
                <Button className="mt-4 w-full rounded-xl" onClick={() => setPlanejar(true)} disabled={!aComprar.length}>
                  <ShoppingCart /> Planejar compra <ArrowRight />
                </Button>
              </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="consumo" className="mt-4">
          <ConsumoServico obra={obra} etapa={etapa} servico={servico} canEdit={isAdmin} />
        </TabsContent>

        <TabsContent value="execucao" className="mt-4">
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="surface p-5">
              <h3 className="font-display text-xl font-bold">Execução</h3>
              {servico.progresso === 0 ? (
                <div className="mt-4 rounded-2xl border border-dashed border-border py-12 text-center">
                  <p className="font-medium">Serviço ainda não iniciado</p>
                  <p className="mt-1 text-sm text-muted-foreground">Registre o andamento em Acompanhamento ou editando o serviço na etapa.</p>
                  <Button asChild variant="outline" className="mt-4 rounded-xl"><Link to="/acompanhamento">Ir para acompanhamento</Link></Button>
                </div>
              ) : (
                <div className="mt-4 space-y-3 text-sm">
                  <div className="flex justify-between"><span className="text-muted-foreground">Andamento registrado</span><span className="font-semibold">{servico.progresso}%</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Etapa</span><span className="font-semibold">{etapa.progresso}% · previsto {etapa.previsto}%</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Situação</span><StatusBadge status={servico.status} /></div>
                </div>
              )}
            </div>
            <div className="surface p-5">
              <h3 className="font-display text-xl font-bold">Compras da etapa</h3>
              {comprasEtapa.length === 0 ? (
                <p className="mt-4 text-sm text-muted-foreground">Nenhuma compra vinculada à etapa {etapa.nome}.</p>
              ) : (
                <ul className="mt-4 divide-y divide-line">
                  {comprasEtapa.map((p) => (
                    <li key={p.id}>
                      <Link to="/compras-notas/compra/$compraId" params={{ compraId: p.id }} className="flex items-center gap-3 py-3 hover:text-primary">
                        <Package className="size-4 shrink-0 text-muted-foreground" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{p.code} · {p.description}</span>
                          <span className="block text-xs text-muted-foreground">{supplierName(p.supplierId)} · {fmtDate(p.purchaseDate)}</span>
                        </span>
                        <PurchaseStatusBadge status={p.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </TabsContent>
      </Tabs>

      <MaterialDialog obra={obra} open={novoMaterial} defaults={{ etapaId: etapa.id, servicoId: servico.id }} onClose={() => setNovoMaterial(false)} />
      <NewPurchaseSheet
        open={planejar}
        onOpenChange={setPlanejar}
        defaultProjectId={obra.id}
        initial={{ etapaId: etapa.id, status: SOLICITADA, description: `Materiais para ${etapa.nome} — ${servico.nome}`, items: aComprar.map((m) => ({ description: m.material, quantity: m.necessidade, unit: m.unidade })) }}
        onCreated={(compraId) => navigate({ to: "/compras-notas/compra/$compraId", params: { compraId } })}
      />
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
