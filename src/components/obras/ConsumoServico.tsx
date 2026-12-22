import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, PackageMinus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { formatBRL } from "@/data/mock";
import { parseValorBR } from "@/lib/compras-config";
import { useCompras } from "@/lib/compras-store";
import { chaveMaterial, planejarMateriais, resumoConsumo } from "@/lib/estoque";
import {
  deleteMovimento,
  fmtDate,
  materiaisObraQuery,
  movimentosObraQuery,
  registrarConsumoServico,
  todayISO,
  type EtapaView,
  type ObraView,
  type ServicoView,
} from "@/lib/obras-api";
import { cn } from "@/lib/utils";

const num = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 3 });

/** Materiais utilizados e descartados no serviço, com o resumo final (previsto x utilizado x descartado). */
export function ConsumoServico({ obra, etapa, servico, canEdit }: { obra: ObraView; etapa: EtapaView; servico: ServicoView; canEdit: boolean }) {
  const qc = useQueryClient();
  const { data: movimentos = [] } = useQuery(movimentosObraQuery(obra.id));
  const { data: previstos = [] } = useQuery(materiaisObraQuery(obra.id));
  const { items } = useCompras();
  const [aberto, setAberto] = useState(false);
  const [apagar, setApagar] = useState<string | null>(null);

  const doServico = movimentos.filter((m) => m.servico_id === servico.id && m.tipo !== "entrada");
  const previstosServico = previstos.filter((p) => p.servico_id === servico.id);
  const resumo = useMemo(() => resumoConsumo(previstosServico, doServico), [previstosServico, doServico]);
  // Preço da última compra do mesmo item (descrição + unidade), para estimar o custo do que foi gasto.
  const preco = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of [...items].reverse()) m.set(chaveMaterial(i.description, i.unit), i.unitPrice);
    return m;
  }, [items]);
  const custoUtilizado = resumo.reduce((s, l) => s + l.utilizado * (preco.get(l.chave) ?? 0), 0);
  const custoDescartado = resumo.reduce((s, l) => s + l.descartado * (preco.get(l.chave) ?? 0), 0);
  const comPreco = resumo.some((l) => preco.has(l.chave));

  return (
    <div className="space-y-5">
      <div className="surface p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-xl font-bold">Materiais utilizados</h3>
            <p className="text-xs text-muted-foreground">O que foi usado e descartado neste serviço. Cada registro sai do estoque da obra.</p>
          </div>
          {canEdit && <Button className="rounded-xl" onClick={() => setAberto(true)}><PackageMinus /> Registrar uso de material</Button>}
        </div>
        {doServico.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border py-10 text-center text-sm text-muted-foreground">
            Nenhum material registrado neste serviço ainda.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-line">
            <table className="w-full min-w-[620px] text-sm">
              <thead>
                <tr className="bg-concrete/70 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-2.5">Data</th>
                  <th className="px-4 py-2.5">Material</th>
                  <th className="px-4 py-2.5">Tipo</th>
                  <th className="px-4 py-2.5 text-right">Quantidade</th>
                  <th className="px-4 py-2.5">Observação</th>
                  {canEdit && <th className="px-4 py-2.5" />}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {doServico.map((m) => (
                  <tr key={m.id}>
                    <td className="whitespace-nowrap px-4 py-2.5 tabular-nums">{fmtDate(m.data)}</td>
                    <td className="px-4 py-2.5 font-medium">{m.material}</td>
                    <td className="px-4 py-2.5">
                      <span className={cn("rounded-lg px-2 py-0.5 text-xs font-semibold", m.tipo === "descarte" ? "bg-primary/10 text-primary" : "bg-structural/10 text-structural")}>
                        {m.tipo === "descarte" ? "Descartado" : "Utilizado"}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums">{num(Number(m.quantidade))} {m.unidade}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{m.observacao || "—"}</td>
                    {canEdit && (
                      <td className="px-4 py-2.5 text-right">
                        <Button size="icon" variant="ghost" className="size-8 rounded-lg" onClick={() => setApagar(m.id)} aria-label={`Excluir registro de ${m.material}`}><Trash2 className="size-3.5" /></Button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="surface p-5">
        <h3 className="font-display text-xl font-bold">Resumo do consumo</h3>
        <p className="mb-4 text-xs text-muted-foreground">Por material: previsto no levantamento do serviço, utilizado, descartado e total gasto.</p>
        {resumo.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sem consumo nem levantamento para este serviço.</p>
        ) : (
          <>
            <div className="overflow-x-auto rounded-2xl border border-line">
              <table className="w-full min-w-[720px] text-sm">
                <thead>
                  <tr className="bg-concrete/70 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    <th className="px-4 py-2.5">Material</th>
                    <th className="px-4 py-2.5 text-right">Previsto</th>
                    <th className="px-4 py-2.5 text-right">Utilizado</th>
                    <th className="px-4 py-2.5 text-right">Descartado</th>
                    <th className="px-4 py-2.5 text-right">Total gasto</th>
                    <th className="px-4 py-2.5 text-right">Perda</th>
                    <th className="px-4 py-2.5 text-right">Previsto − utilizado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {resumo.map((l) => (
                    <tr key={l.chave}>
                      <td className="px-4 py-2.5 font-medium">{l.material}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums text-muted-foreground">{l.previsto ? `${num(l.previsto)} ${l.unidade}` : "—"}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums">{num(l.utilizado)} {l.unidade}</td>
                      <td className={cn("whitespace-nowrap px-4 py-2.5 text-right tabular-nums", l.descartado > 0 && "text-primary")}>{num(l.descartado)} {l.unidade}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-semibold tabular-nums">{num(l.total)} {l.unidade}</td>
                      <td className={cn("px-4 py-2.5 text-right tabular-nums", l.perdaPct > 10 && "font-semibold text-primary")}>{l.total ? `${num(l.perdaPct)}%` : "—"}</td>
                      <td className={cn("whitespace-nowrap px-4 py-2.5 text-right tabular-nums", l.previsto && l.saldoPrevisto < 0 && "text-primary")}>
                        {l.previsto ? `${l.saldoPrevisto > 0 ? "+" : ""}${num(l.saldoPrevisto)} ${l.unidade}` : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <Card label="Custo do utilizado" value={comPreco ? formatBRL(Math.round(custoUtilizado * 100) / 100) : "—"} />
              <Card label="Custo do descartado" value={comPreco ? formatBRL(Math.round(custoDescartado * 100) / 100) : "—"} tone={custoDescartado > 0 ? "primary" : undefined} />
              <Card label="Total gasto" value={comPreco ? formatBRL(Math.round((custoUtilizado + custoDescartado) * 100) / 100) : "—"} />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {comPreco ? "Custos estimados pelo preço da última compra de cada material; materiais sem compra registrada ficam fora da conta." : "Custos aparecem quando o material tiver uma compra registrada."}
            </p>
          </>
        )}
      </div>

      <RegistrarUso obra={obra} etapa={etapa} servico={servico} open={aberto} onClose={() => setAberto(false)} />

      <AlertDialog open={!!apagar} onOpenChange={(o) => !o && setApagar(null)}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir este registro?</AlertDialogTitle>
            <AlertDialogDescription>A quantidade volta para o saldo do estoque da obra.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="rounded-xl"
              onClick={async () => {
                if (!apagar) return;
                try {
                  await deleteMovimento(apagar);
                  await qc.invalidateQueries({ queryKey: ["obras", "estoque", obra.id] });
                  toast.success("Registro excluído.");
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "Não foi possível excluir.");
                }
                setApagar(null);
              }}
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Card({ label, value, tone }: { label: string; value: string; tone?: "primary" | undefined }) {
  return (
    <div className={cn("rounded-2xl border border-line p-3.5", tone === "primary" && "border-primary/30 bg-primary/[0.04]")}>
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={cn("kpi mt-1 text-xl", tone === "primary" && "text-primary")}>{value}</p>
    </div>
  );
}

const vazio = { material: "", unidade: "", utilizado: "", descartado: "", data: "", observacao: "" };

function RegistrarUso({ obra, etapa, servico, open, onClose }: { obra: ObraView; etapa: EtapaView; servico: ServicoView; open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const { data: movimentos = [] } = useQuery(movimentosObraQuery(obra.id));
  const { data: previstos = [] } = useQuery(materiaisObraQuery(obra.id));
  const [v, setV] = useState(vazio);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) setV({ ...vazio, data: todayISO() });
  }, [open]);

  // Sugestões: levantamento do serviço, depois da etapa, depois da obra, depois o que já passou pelo estoque.
  const sugestoes = useMemo(() => {
    const vistos = new Map<string, { material: string; unidade: string; origem: string }>();
    const add = (material: string, unidade: string, origem: string) => {
      const k = chaveMaterial(material, unidade);
      if (material.trim() && !vistos.has(k)) vistos.set(k, { material: material.trim(), unidade: unidade.trim(), origem });
    };
    for (const p of previstos.filter((x) => x.servico_id === servico.id)) add(p.material, p.unidade, "previsto no serviço");
    for (const p of previstos.filter((x) => x.etapa_id === etapa.id)) add(p.material, p.unidade, "previsto na etapa");
    for (const p of previstos) add(p.material, p.unidade, "previsto na obra");
    for (const m of movimentos) add(m.material, m.unidade, "no estoque");
    return [...vistos.values()];
  }, [previstos, movimentos, servico.id, etapa.id]);

  const estoque = useMemo(() => new Map(planejarMateriais([], movimentos, todayISO()).map((l) => [l.chave, l.estoque])), [movimentos]);
  const disponivel = v.material.trim() ? estoque.get(chaveMaterial(v.material, v.unidade)) ?? 0 : null;
  const utilizado = v.utilizado.trim() ? parseValorBR(v.utilizado) : 0;
  const descartado = v.descartado.trim() ? parseValorBR(v.descartado) : 0;
  const total = (Number.isFinite(utilizado) ? utilizado : 0) + (Number.isFinite(descartado) ? descartado : 0);

  const escolherMaterial = (nome: string) => {
    const s = sugestoes.find((x) => x.material.toLowerCase() === nome.trim().toLowerCase());
    setV((cur) => ({ ...cur, material: nome, unidade: s && !cur.unidade ? s.unidade : cur.unidade }));
  };

  const salvar = async () => {
    const erro = !v.material.trim()
      ? "Informe o material."
      : !Number.isFinite(utilizado) || !Number.isFinite(descartado) || utilizado < 0 || descartado < 0
        ? "Quantidades inválidas."
        : total <= 0 ? "Informe a quantidade utilizada ou descartada." : null;
    if (erro) {
      toast.error(erro);
      return;
    }
    setSaving(true);
    try {
      await registrarConsumoServico({ obra_id: obra.id, servico_id: servico.id, material: v.material.trim(), unidade: v.unidade.trim(), utilizado, descartado, data: v.data || todayISO(), observacao: v.observacao.trim() });
      await qc.invalidateQueries({ queryKey: ["obras", "estoque", obra.id] });
      toast.success("Uso de material registrado.", { description: `${v.material.trim()} · ${num(utilizado)} utilizado${descartado ? ` · ${num(descartado)} descartado` : ""}` });
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível registrar.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Registrar uso de material</DialogTitle>
          <DialogDescription>{servico.nome} · escolha um material da lista ou digite um novo.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid grid-cols-[1fr_110px] gap-3">
            <F label="Material">
              <Input value={v.material} onChange={(e) => escolherMaterial(e.target.value)} list="materiais-servico" placeholder="Selecione ou digite" aria-label="Material utilizado" className="h-10 rounded-xl" />
              <datalist id="materiais-servico">{sugestoes.map((s) => <option key={s.material + s.unidade} value={s.material}>{`${s.unidade} · ${s.origem}`}</option>)}</datalist>
            </F>
            <F label="Unidade"><Input value={v.unidade} onChange={(e) => setV({ ...v, unidade: e.target.value })} placeholder="un, m³, kg" aria-label="Unidade do material" className="h-10 rounded-xl" /></F>
          </div>
          {sugestoes.length > 0 && !v.material && (
            <div className="flex flex-wrap gap-1.5">
              {sugestoes.slice(0, 6).map((s) => (
                <button key={s.material + s.unidade} type="button" onClick={() => setV({ ...v, material: s.material, unidade: s.unidade })} className="rounded-lg border border-line px-2.5 py-1 text-xs hover:bg-concrete">
                  {s.material} <span className="text-muted-foreground">({s.unidade})</span>
                </button>
              ))}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <F label="Quantidade utilizada"><Input value={v.utilizado} onChange={(e) => setV({ ...v, utilizado: e.target.value })} inputMode="decimal" placeholder="0" aria-label="Quantidade utilizada" className="h-10 rounded-xl" /></F>
            <F label="Quantidade descartada"><Input value={v.descartado} onChange={(e) => setV({ ...v, descartado: e.target.value })} inputMode="decimal" placeholder="0" aria-label="Quantidade descartada" className="h-10 rounded-xl" /></F>
          </div>
          {disponivel !== null && (
            <p className={cn("flex items-center gap-2 rounded-xl px-3 py-2 text-sm", total > disponivel ? "bg-primary/[0.06] text-primary" : "bg-concrete")}>
              {total > disponivel && <AlertTriangle className="size-4 shrink-0" />}
              Em estoque: <b className="tabular-nums">{num(Math.max(0, disponivel))} {v.unidade}</b>
              {total > disponivel && " — o registro vai deixar o saldo negativo (registre a entrada do material em Materiais)."}
            </p>
          )}
          <div className="grid grid-cols-[150px_1fr] gap-3">
            <F label="Data"><Input type="date" value={v.data} onChange={(e) => setV({ ...v, data: e.target.value })} aria-label="Data do uso" className="h-10 rounded-xl" /></F>
            <F label="Observação"><Input value={v.observacao} onChange={(e) => setV({ ...v, observacao: e.target.value })} placeholder="Ex.: sobra de concretagem, quebra no transporte" aria-label="Observação" className="h-10 rounded-xl" /></F>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" className="rounded-xl" onClick={onClose}>Cancelar</Button>
          <Button className="rounded-xl" onClick={salvar} disabled={saving}>{saving ? "Salvando..." : "Registrar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function F({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="grid gap-1.5"><Label className="text-xs text-muted-foreground">{label}</Label>{children}</div>;
}
