import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowDownToLine, ArrowUpFromLine, Package, ShoppingCart, Trash2, Warehouse } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { StatCard } from "@/components/shared/StatCard";
import { Reveal } from "@/components/shared/Reveal";
import { ObraSelect, pickObra } from "@/components/obras/ObraSelect";
import { LevantamentoMateriais } from "@/components/obras/LevantamentoMateriais";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSession } from "@/routes/_authenticated/route";
import { fmtDate, materiaisObraQuery, movimentosObraQuery, obrasQuery, registrarMovimento, todayISO, type TipoMovimento } from "@/lib/obras-api";
import { planejarMateriais, type LinhaMaterial } from "@/lib/estoque";
import { cn } from "@/lib/utils";

const filtros = [
  { id: "todas", label: "Todos", dias: Infinity },
  { id: "7", label: "Próximos 7 dias", dias: 7 },
  { id: "15", label: "Próximos 15 dias", dias: 15 },
  { id: "30", label: "Próximos 30 dias", dias: 30 },
];
const num = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });

export function MateriaisPanel() {
  const qc = useQueryClient();
  const isAdmin = useSession().role === "admin";
  const [aba, setAba] = useState("planejamento");
  const { data: obras = [], isLoading } = useQuery(obrasQuery);
  const [obraId, setObraId] = useState<string>();
  const obra = pickObra(obras, obraId);
  const { data: previstos = [] } = useQuery({ ...materiaisObraQuery(obra?.id ?? ""), enabled: !!obra });
  const { data: movimentos = [] } = useQuery({ ...movimentosObraQuery(obra?.id ?? ""), enabled: !!obra });
  const [filtro, setFiltro] = useState("todas");
  const [sel, setSel] = useState<LinhaMaterial | null>(null);
  const [novo, setNovo] = useState<{ material: string; unidade: string; tipo: TipoMovimento } | null>(null);

  const linhas = useMemo(() => planejarMateriais(previstos, movimentos, todayISO()), [previstos, movimentos]);
  const servicoNome = useMemo(() => new Map((obra?.etapas ?? []).flatMap((e) => e.servicos.map((sv) => [sv.id, sv.nome] as const))), [obra]);
  const dias = filtros.find((f) => f.id === filtro)?.dias ?? Infinity;
  const rows = linhas.filter((l) => dias === Infinity || (l.diasParaNecessidade !== null && l.diasParaNecessidade <= dias));

  if (isLoading) return null;
  if (!obra) return <div className="surface p-10 text-center text-sm text-muted-foreground">Cadastre uma obra para planejar materiais.</div>;

  const movDoSel = sel ? movimentos.filter((m) => `${m.material.trim().toLowerCase()}|${m.unidade.trim().toLowerCase()}` === sel.chave) : [];

  return (
    <Tabs value={aba} onValueChange={setAba} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TabsList className="h-11 rounded-xl bg-card p-1">
          <TabsTrigger value="planejamento" className="rounded-lg px-4 data-[state=active]:bg-graphite data-[state=active]:text-primary-foreground">Planejamento de compra</TabsTrigger>
          <TabsTrigger value="levantamento" className="rounded-lg px-4 data-[state=active]:bg-graphite data-[state=active]:text-primary-foreground">Levantamento de materiais</TabsTrigger>
        </TabsList>
        <ObraSelect obras={obras} value={obra} onChange={setObraId} />
      </div>

      <TabsContent value="levantamento" className="mt-0">
        <LevantamentoMateriais obra={obra} canEdit={isAdmin} />
      </TabsContent>

      <TabsContent value="planejamento" className="mt-0 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {filtros.map((f) => (
            <button key={f.id} onClick={() => setFiltro(f.id)} className={cn("h-9 rounded-xl border border-line bg-card px-3.5 text-sm font-medium text-muted-foreground transition-colors hover:border-border", filtro === f.id && "border-graphite bg-graphite text-primary-foreground")}>
              {f.label}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="rounded-xl" onClick={() => setNovo({ material: "", unidade: "", tipo: "entrada" })}><ArrowDownToLine /> Registrar entrada</Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Materiais previstos" numericValue={linhas.filter((l) => l.previsto > 0).length} icon={<Package className="size-4" />} />
        <StatCard label="Com estoque" numericValue={linhas.filter((l) => l.estoque > 0).length} icon={<Warehouse className="size-4" />} delay={0.05} />
        <StatCard label="A comprar" numericValue={linhas.filter((l) => l.comprar > 0).length} icon={<ShoppingCart className="size-4" />} delay={0.1} />
        <StatCard label="Críticos" numericValue={linhas.filter((l) => l.status === "Crítico").length} icon={<AlertTriangle className="size-4" />} hint="Necessários em até 7 dias" delay={0.15} tone="primary" />
      </div>

      <Reveal delay={0.1} className="surface overflow-hidden">
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full min-w-[900px] text-sm">
            <thead>
              <tr className="bg-concrete/70 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <th className="px-5 py-3">Material</th>
                <th className="px-5 py-3">Etapa</th>
                <th className="px-5 py-3">Comprar até</th>
                <th className="px-5 py-3 text-right">Previsto</th>
                <th className="px-5 py-3 text-right">Estoque</th>
                <th className="px-5 py-3 text-right">Descartado</th>
                <th className="px-5 py-3 text-right">Comprar</th>
                <th className="px-5 py-3">Situação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((m) => (
                <tr key={m.chave} onClick={() => setSel(m)} className="cursor-pointer transition-colors hover:bg-concrete/40">
                  <td className="px-5 py-3.5 font-medium">{m.material}</td>
                  <td className="px-5 py-3.5 text-muted-foreground">{m.etapas.join(", ") || "—"}</td>
                  <td className="px-5 py-3.5">
                    {m.comprarAte ? <span className={cn("tabular-nums", m.status === "Crítico" && "font-semibold text-primary")}>{fmtDate(m.comprarAte)}</span> : "—"}
                  </td>
                  <td className="px-5 py-3.5 text-right tabular-nums">{num(m.previsto)} {m.unidade}</td>
                  <td className="px-5 py-3.5 text-right tabular-nums text-muted-foreground">{num(m.estoque)} {m.unidade}</td>
                  <td className={cn("px-5 py-3.5 text-right tabular-nums text-muted-foreground", m.descartado > 0 && "text-primary")}>{num(m.descartado)} {m.unidade}</td>
                  <td className={cn("px-5 py-3.5 text-right font-semibold tabular-nums", m.comprar > 0 && "text-primary")}>{num(m.comprar)} {m.unidade}</td>
                  <td className="px-5 py-3.5">
                    <span className={cn("rounded-lg px-2 py-0.5 text-xs font-semibold", m.status === "Crítico" ? "bg-primary/10 text-primary" : m.status === "Comprar" ? "bg-warning/15 text-foreground" : "bg-success/10 text-success")}>{m.status}</span>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr><td colSpan={8} className="px-5 py-12 text-center text-sm text-muted-foreground">
                  {linhas.length === 0 ? (
                    <>
                      Nenhum material previsto ainda.{" "}
                      <button type="button" className="font-medium text-primary hover:underline" onClick={() => setAba("levantamento")}>Faça o levantamento manual</button>
                      {" "}ou vincule uma análise de projetos à obra.
                    </>
                  ) : "Nenhuma necessidade de material neste período."}
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Reveal>
      </TabsContent>

      <Sheet open={!!sel} onOpenChange={(o) => !o && setSel(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          {sel && (
            <>
              <SheetHeader>
                <SheetTitle className="font-display text-2xl">{sel.material}</SheetTitle>
                <SheetDescription>{sel.etapas.join(", ") || "Sem etapa"}{sel.comprarAte ? ` · comprar até ${fmtDate(sel.comprarAte)}` : ""}</SheetDescription>
              </SheetHeader>
              <div className="mt-6 space-y-6">
                <div className="grid grid-cols-3 gap-3">
                  {([["Previsto", sel.previsto], ["Estoque", sel.estoque], ["Comprar", sel.comprar], ["Utilizado", sel.consumido], ["Descartado", sel.descartado], ["Perda", sel.consumido + sel.descartado ? Math.round((sel.descartado / (sel.consumido + sel.descartado)) * 1000) / 10 : 0]] as const).map(([l, v], i) => (
                    <div key={l} className={cn("rounded-2xl border border-line p-3.5", i === 2 && v > 0 && "border-primary/30 bg-primary/[0.04]")}>
                      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{l}</p>
                      <p className={cn("kpi mt-1 text-xl", i === 2 && v > 0 && "text-primary")}>{num(v)} {l === "Perda" ? "%" : sel.unidade}</p>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Button className="flex-1 rounded-xl" onClick={() => setNovo({ material: sel.material, unidade: sel.unidade, tipo: "entrada" })}><ArrowDownToLine /> Entrada</Button>
                  <Button variant="outline" className="flex-1 rounded-xl" onClick={() => setNovo({ material: sel.material, unidade: sel.unidade, tipo: "descarte" })}><Trash2 /> Descarte</Button>
                  <Button variant="outline" className="flex-1 rounded-xl" onClick={() => setNovo({ material: sel.material, unidade: sel.unidade, tipo: "saida" })}><ArrowUpFromLine /> Saída</Button>
                </div>
                <section>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Movimentações</p>
                  {movDoSel.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted-foreground">Nenhuma movimentação registrada.</p>
                  ) : (
                    <ul className="divide-y divide-line rounded-2xl border border-line">
                      {movDoSel.map((m) => (
                        <li key={m.id} className="flex items-center justify-between px-4 py-3 text-sm">
                          <div><p className="font-medium">{m.tipo === "entrada" ? "Entrada" : m.tipo === "descarte" ? "Descarte" : "Saída"}</p><p className="text-xs text-muted-foreground">{fmtDate(m.data)}{m.servico_id && servicoNome.get(m.servico_id) ? ` · ${servicoNome.get(m.servico_id)}` : ""}{m.observacao ? ` · ${m.observacao}` : ""}</p></div>
                          <span className={cn("font-semibold tabular-nums", m.tipo === "saida" && "text-muted-foreground", m.tipo === "descarte" && "text-primary")}>{m.tipo === "entrada" ? "+" : "−"}{num(Number(m.quantidade))} {m.unidade}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      <Sheet open={!!novo} onOpenChange={(o) => !o && setNovo(null)}>
        <SheetContent className="w-full sm:max-w-md">
          {novo && (
            <MovimentoForm
              inicial={novo}
              onSalvar={async (v) => {
                try {
                  await registrarMovimento({ ...v, obra_id: obra.id });
                  await qc.invalidateQueries({ queryKey: ["obras", "estoque", obra.id] });
                  toast.success(v.tipo === "entrada" ? "Entrada registrada." : v.tipo === "descarte" ? "Descarte registrado." : "Saída registrada.");
                  setNovo(null);
                  setSel(null);
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "Não foi possível registrar.");
                }
              }}
            />
          )}
        </SheetContent>
      </Sheet>
    </Tabs>
  );
}

function MovimentoForm({ inicial, onSalvar }: { inicial: { material: string; unidade: string; tipo: TipoMovimento }; onSalvar: (v: { material: string; unidade: string; tipo: TipoMovimento; quantidade: number; data: string; observacao: string }) => Promise<void> }) {
  const [v, setV] = useState({ ...inicial, quantidade: "", data: todayISO(), observacao: "" });
  const [salvando, setSalvando] = useState(false);
  const q = Number(v.quantidade.replace(",", "."));
  const valido = v.material.trim() && q > 0;
  return (
    <>
      <SheetHeader>
        <SheetTitle className="font-display text-2xl">{v.tipo === "entrada" ? "Registrar entrada" : v.tipo === "descarte" ? "Registrar descarte" : "Registrar saída"}</SheetTitle>
        <SheetDescription>{v.tipo === "entrada" ? "Material recebido no canteiro." : v.tipo === "descarte" ? "Perda, quebra ou sobra inutilizada: sai do estoque sem atender a necessidade." : "Material usado na obra. Para ligar a um serviço, registre na página do serviço."}</SheetDescription>
      </SheetHeader>
      <form
        className="mt-6 grid gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!valido) return;
          setSalvando(true);
          await onSalvar({ ...v, material: v.material.trim(), unidade: v.unidade.trim(), quantidade: q, observacao: v.observacao.trim() });
          setSalvando(false);
        }}
      >
        <div className="grid gap-1.5"><Label>Material</Label><Input value={v.material} onChange={(e) => setV({ ...v, material: e.target.value })} className="h-11 rounded-xl" /></div>
        <div className="grid grid-cols-2 gap-3">
          <div className="grid gap-1.5"><Label>Quantidade</Label><Input inputMode="decimal" value={v.quantidade} onChange={(e) => setV({ ...v, quantidade: e.target.value })} className="h-11 rounded-xl" /></div>
          <div className="grid gap-1.5"><Label>Unidade</Label><Input value={v.unidade} onChange={(e) => setV({ ...v, unidade: e.target.value })} placeholder="sc, m³, un" className="h-11 rounded-xl" /></div>
        </div>
        <div className="grid gap-1.5"><Label>Data</Label><Input type="date" value={v.data} onChange={(e) => setV({ ...v, data: e.target.value })} className="h-11 rounded-xl" /></div>
        <div className="grid gap-1.5"><Label>Observação</Label><Input value={v.observacao} onChange={(e) => setV({ ...v, observacao: e.target.value })} placeholder="Fornecedor, nota, frente de serviço…" className="h-11 rounded-xl" /></div>
        <Button type="submit" className="rounded-xl" disabled={!valido || salvando}>Salvar</Button>
      </form>
    </>
  );
}
