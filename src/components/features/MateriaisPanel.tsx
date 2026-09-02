import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, ArrowRight, Package, ShoppingCart, TrendingDown, Wallet } from "lucide-react";
import { Area, AreaChart, CartesianGrid, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StatCard } from "@/components/shared/StatCard";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Reveal } from "@/components/shared/Reveal";
import { formatBRL, materiais, previsoesConsumo, type MaterialPlan } from "@/data/mock";
import { cn } from "@/lib/utils";

const filtros = [
  { id: "todas", label: "Todas as etapas", dias: Infinity },
  { id: "7", label: "Próximos 7 dias", dias: 7 },
  { id: "15", label: "Próximos 15 dias", dias: 15 },
  { id: "30", label: "Próximos 30 dias", dias: 30 },
];

export function MateriaisPanel({ embedded = false }: { embedded?: boolean }) {
  const [filtro, setFiltro] = useState("todas");
  const [selected, setSelected] = useState<MaterialPlan | null>(null);
  const [previsaoId, setPrevisaoId] = useState("cimento-cp2");
  const dias = filtros.find((f) => f.id === filtro)?.dias ?? Infinity;
  const rows = useMemo(() => materiais.filter((m) => m.diasParaNecessidade <= dias), [dias]);
  const previsao = previsoesConsumo.find((p) => p.materialId === previsaoId) ?? previsoesConsumo[0]!;
  const estoqueEstimado = previsao.estoqueAtual - previsao.consumo30d;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {filtros.map((f) => (
          <button key={f.id} onClick={() => setFiltro(f.id)} className={cn("h-9 rounded-xl border border-line bg-card px-3.5 text-sm font-medium text-muted-foreground transition-colors hover:border-border", filtro === f.id && "border-graphite bg-graphite text-primary-foreground")}>
            {f.label}
          </button>
        ))}
      </div>

      {!embedded && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Materiais previstos" numericValue={1240000} format={formatBRL} icon={<Package className="size-4" />} />
          <StatCard label="Já comprados" numericValue={486500} format={formatBRL} icon={<ShoppingCart className="size-4" />} hint="39% do previsto" delay={0.05} />
          <StatCard label="Próximas necessidades" numericValue={84320} format={formatBRL} icon={<Wallet className="size-4" />} hint="Próximos 30 dias" delay={0.1} />
          <StatCard label="Materiais críticos" numericValue={4} icon={<AlertTriangle className="size-4" />} hint="Necessários em até 7 dias" delay={0.15} tone="primary" />
        </div>
      )}

      <Reveal delay={0.15} className="surface overflow-hidden">
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="bg-concrete/70 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <th className="px-5 py-3">Material</th>
                <th className="px-5 py-3">Etapa</th>
                <th className="px-5 py-3">Necessário em</th>
                <th className="px-5 py-3 text-right">Previsto</th>
                <th className="px-5 py-3 text-right">Estoque</th>
                <th className="px-5 py-3 text-right">Comprar</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((m, i) => (
                <motion.tr key={m.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.04 }} onClick={() => setSelected(m)} className="cursor-pointer transition-colors hover:bg-concrete/40">
                  <td className="px-5 py-3.5 font-medium">{m.nome}</td>
                  <td className="px-5 py-3.5 text-muted-foreground">{m.etapa}</td>
                  <td className="px-5 py-3.5"><span className={cn("font-display text-lg font-bold tabular-nums", m.diasParaNecessidade <= 7 ? "text-primary" : "text-foreground")}>{m.diasParaNecessidade} dias</span></td>
                  <td className="px-5 py-3.5 text-right tabular-nums">{m.previsto}</td>
                  <td className="px-5 py-3.5 text-right tabular-nums text-muted-foreground">{m.estoque}</td>
                  <td className={cn("px-5 py-3.5 text-right font-semibold tabular-nums", m.comprar !== "0" && "text-primary")}>{m.comprar}</td>
                  <td className="px-5 py-3.5"><StatusBadge status={m.status} /></td>
                </motion.tr>
              ))}
              {rows.length === 0 && (
                <tr><td colSpan={7} className="px-5 py-12 text-center text-sm text-muted-foreground">Nenhuma necessidade de material neste período.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Reveal>

      {/* Previsão de consumo */}
      <Reveal delay={0.25} className="surface p-5">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-xl font-bold">Previsão de consumo</h3>
            <p className="text-xs text-muted-foreground">Projeção de estoque com base nos serviços planejados para os próximos 30 dias.</p>
          </div>
          <Select value={previsaoId} onValueChange={setPrevisaoId}>
            <SelectTrigger className="h-10 w-56 rounded-xl"><SelectValue /></SelectTrigger>
            <SelectContent className="rounded-xl">
              {previsoesConsumo.map((p) => <SelectItem key={p.materialId} value={p.materialId}>{p.nome}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-5 lg:grid-cols-[280px_1fr]">
          <div className="space-y-3">
            <Kpi label="Estoque atual" value={`${previsao.estoqueAtual} ${previsao.unidade}`} />
            <Kpi label="Consumo previsto (30 dias)" value={`${previsao.consumo30d} ${previsao.unidade}`} />
            <Kpi label="Estoque estimado" value={`${Math.max(0, estoqueEstimado)} ${previsao.unidade}`} tone={estoqueEstimado < previsao.estoqueMinimo ? "warn" : "ok"} />
            <Kpi label="Estoque mínimo" value={`${previsao.estoqueMinimo} ${previsao.unidade}`} />
          </div>
          <div>
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={previsao.serie} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="estoqueFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.2} />
                    <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--line)" />
                <XAxis dataKey="dia" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid var(--line)", fontSize: 12 }} />
                <ReferenceLine y={previsao.estoqueMinimo} stroke="var(--muted-foreground)" strokeDasharray="4 4" label={{ value: "Estoque mínimo", position: "insideTopRight", fontSize: 11, fill: "var(--muted-foreground)" }} />
                <Area type="monotone" dataKey="estoque" name="Estoque" stroke="var(--primary)" strokeWidth={2.5} fill="url(#estoqueFill)" dot={false} />
                <Line type="monotone" dataKey="consumo" name="Consumo previsto" stroke="var(--structural)" strokeWidth={1.5} dot={false} />
              </AreaChart>
            </ResponsiveContainer>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-primary/[0.04] p-4">
              <div className="flex items-start gap-3">
                <TrendingDown className="mt-0.5 size-4 shrink-0 text-primary" />
                <p className="text-sm">
                  {previsao.diasAteMinimo > 0
                    ? <>Com o consumo previsto, o estoque ficará abaixo do mínimo em aproximadamente <b>{previsao.diasAteMinimo} dias</b>.</>
                    : <>O estoque atual já está <b>abaixo do mínimo</b> para a demanda das próximas etapas.</>}
                </p>
              </div>
              <Button className="rounded-xl" onClick={() => toast.success("Reposição planejada.", { description: `${previsao.nome} adicionado ao planejamento de compras.` })}>Planejar reposição</Button>
            </div>
          </div>
        </div>
      </Reveal>

      {/* Drawer */}
      <Sheet open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          {selected && (
            <>
              <SheetHeader>
                <div className="flex items-center gap-2"><StatusBadge status={selected.status} /><span className="text-xs text-muted-foreground">Necessário em {selected.diasParaNecessidade} dias</span></div>
                <SheetTitle className="font-display text-2xl">{selected.nome}</SheetTitle>
                <SheetDescription>Preço médio {selected.precoMedio} · Consumo {selected.consumoMensal}</SheetDescription>
              </SheetHeader>
              <div className="mt-6 space-y-6">
                <div className="grid grid-cols-3 gap-3">
                  {[["Previsto", selected.previsto], ["Estoque", selected.estoque], ["Comprar", selected.comprar]].map(([l, v], i) => (
                    <div key={l} className={cn("rounded-2xl border border-line p-3.5", i === 2 && selected.comprar !== "0" && "border-primary/30 bg-primary/[0.04]")}>
                      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{l}</p>
                      <p className={cn("kpi mt-1 text-xl", i === 2 && selected.comprar !== "0" && "text-primary")}>{v}</p>
                    </div>
                  ))}
                </div>
                <section>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Etapas relacionadas</p>
                  <div className="flex flex-wrap gap-1.5">{selected.etapasRelacionadas.map((e) => <span key={e} className="rounded-lg bg-concrete px-2.5 py-1 text-xs font-medium">{e}</span>)}</div>
                </section>
                <section>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Histórico de compras</p>
                  {selected.historico.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted-foreground">Nenhuma compra registrada.</p>
                  ) : (
                    <ul className="divide-y divide-line rounded-2xl border border-line">
                      {selected.historico.map((h) => (
                        <li key={h.data + h.valor} className="flex items-center justify-between px-4 py-3 text-sm">
                          <div><p className="font-medium">{h.fornecedor}</p><p className="text-xs text-muted-foreground">{h.data} · {h.quantidade}</p></div>
                          <span className="font-semibold tabular-nums">{h.valor}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
                {selected.servicoId === "alv-2" && (
                  <Button asChild className="w-full rounded-xl">
                    <Link to="/obras/$id/etapas/$etapaId/$servicoId" params={{ id: "residencial-aurora", etapaId: selected.etapaId, servicoId: selected.servicoId }} search={{ tab: "materiais" }}>
                      Abrir etapa e planejar compra <ArrowRight />
                    </Link>
                  </Button>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function Kpi({ label, value, tone }: { label: string; value: string; tone?: "warn" | "ok" }) {
  return (
    <div className={cn("rounded-2xl border border-line p-4", tone === "warn" && "border-primary/30 bg-primary/[0.04]")}>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={cn("kpi mt-1 text-2xl", tone === "warn" && "text-primary")}>{value}</p>
    </div>
  );
}
