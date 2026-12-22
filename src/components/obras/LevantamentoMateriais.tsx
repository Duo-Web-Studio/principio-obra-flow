import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Calculator, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  createMaterialPrevisto,
  deleteMaterialPrevisto,
  fmtDate,
  invalidateMateriais,
  materiaisObraQuery,
  updateMaterialPrevisto,
  type MaterialPrevistoRow,
  type ObraView,
} from "@/lib/obras-api";
import { avaliarFormula, quantidadeComPerda } from "@/lib/ia/formula";
import { parseQuantidade } from "@/lib/ia/sincronizar-plano";
import { parseValorBR } from "@/lib/compras-config";
import { cn } from "@/lib/utils";

const UNIDADES = ["un", "m", "m²", "m³", "kg", "sc", "l", "cx", "pç", "t", "vb"];
const num = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 3 });

export function origemMaterial(m: MaterialPrevistoRow): { label: string; tone: string } {
  if (!m.editado_manual) return { label: "Análise IA", tone: "bg-structural/10 text-structural" };
  if (m.origem_ref) return { label: "IA ajustado", tone: "bg-warning/20 text-foreground" };
  return { label: "Manual", tone: "bg-success/10 text-success" };
}

/** Levantamento de materiais e quantitativos da obra: feito à mão, vindo da Análise IA, ou os dois. */
export function LevantamentoMateriais({ obra, canEdit }: { obra: ObraView; canEdit: boolean }) {
  const qc = useQueryClient();
  const { data: linhas = [], isLoading } = useQuery(materiaisObraQuery(obra.id));
  const [dlg, setDlg] = useState<{ row?: MaterialPrevistoRow } | null>(null);
  const [del, setDel] = useState<MaterialPrevistoRow | null>(null);

  const servicoNome = useMemo(() => new Map(obra.etapas.flatMap((e) => e.servicos.map((s) => [s.id, s.nome] as const))), [obra.etapas]);
  const grupos = useMemo(() => {
    const out = obra.etapas.map((e) => ({ id: e.id, nome: e.nome, linhas: linhas.filter((l) => l.etapa_id === e.id) }));
    const sem = linhas.filter((l) => !l.etapa_id || !obra.etapas.some((e) => e.id === l.etapa_id));
    if (sem.length) out.push({ id: "sem", nome: "Sem etapa", linhas: sem });
    return out.filter((g) => g.linhas.length);
  }, [linhas, obra.etapas]);
  const manuais = linhas.filter((l) => l.editado_manual).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {linhas.length
            ? `${linhas.length} material(is) no levantamento · ${manuais} manual(is) · ${linhas.length - manuais} da análise de projetos`
            : "Levante os materiais e quantitativos da obra à mão, ou use a Análise de Projetos IA. Os dois podem ser combinados."}
        </p>
        <div className="flex gap-2">
          <Button asChild variant="outline" className="rounded-xl"><Link to="/analise-ia"><Sparkles /> Levantar com IA</Link></Button>
          {canEdit && <Button className="rounded-xl" onClick={() => setDlg({})}><Plus /> Adicionar material</Button>}
        </div>
      </div>

      {!isLoading && grupos.length === 0 && (
        <div className="surface py-14 text-center text-sm text-muted-foreground">
          Nenhum material levantado ainda.{canEdit && " Use \"Adicionar material\" para o levantamento manual (quantidade direta ou memória de cálculo)."}
        </div>
      )}

      {grupos.map((g) => (
        <div key={g.id} className="surface overflow-hidden">
          <p className="border-b border-line bg-concrete/50 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{g.nome}</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                  <th className="px-5 py-2 font-semibold">Material</th>
                  <th className="px-3 py-2 font-semibold">Serviço</th>
                  <th className="px-3 py-2 text-right font-semibold">Quantidade</th>
                  <th className="px-3 py-2 font-semibold">Memória de cálculo</th>
                  <th className="px-3 py-2 font-semibold">Comprar até</th>
                  <th className="px-3 py-2 font-semibold">Origem</th>
                  {canEdit && <th className="px-3 py-2" />}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {g.linhas.map((l) => {
                  const o = origemMaterial(l);
                  return (
                    <tr key={l.id}>
                      <td className="px-5 py-2.5 font-medium">{l.material}</td>
                      <td className="px-3 py-2.5 text-muted-foreground">{(l.servico_id && servicoNome.get(l.servico_id)) || "—"}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold tabular-nums">{num(Number(l.quantidade))} {l.unidade}</td>
                      <td className="px-3 py-2.5 font-mono text-xs text-muted-foreground">{l.memoria_calculo ? `${l.memoria_calculo}${Number(l.perda) ? ` + ${num(Number(l.perda))}%` : ""}` : "—"}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">{fmtDate(l.comprar_ate)}</td>
                      <td className="px-3 py-2.5"><span className={cn("rounded-lg px-2 py-0.5 text-xs font-semibold", o.tone)}>{o.label}</span></td>
                      {canEdit && (
                        <td className="whitespace-nowrap px-3 py-2.5 text-right">
                          <Button size="icon" variant="ghost" className="size-8 rounded-lg" onClick={() => setDlg({ row: l })} aria-label={`Editar ${l.material}`}><Pencil className="size-3.5" /></Button>
                          <Button size="icon" variant="ghost" className="size-8 rounded-lg" onClick={() => setDel(l)} aria-label={`Excluir ${l.material}`}><Trash2 className="size-3.5" /></Button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ))}

      <MaterialDialog obra={obra} open={!!dlg} row={dlg?.row} onClose={() => setDlg(null)} />

      <AlertDialog open={!!del} onOpenChange={(o) => !o && setDel(null)}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir "{del?.material}" do levantamento?</AlertDialogTitle>
            <AlertDialogDescription>
              {del && !del.editado_manual
                ? "Este material veio da análise de projetos: se a análise for enviada de novo para a obra, ele volta. Para mantê-lo diferente, edite em vez de excluir."
                : "O material sai do planejamento de compras da obra. Esta ação não pode ser desfeita."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="rounded-xl"
              onClick={async () => {
                if (!del) return;
                try {
                  await deleteMaterialPrevisto(del.id);
                  await invalidateMateriais(qc, obra.id);
                  toast.success("Material excluído do levantamento.");
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "Não foi possível excluir.");
                }
                setDel(null);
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

const vazio = { material: "", unidade: "un", modo: "quantidade" as "quantidade" | "formula", quantidade: "", formula: "", perda: "0", etapaId: "nenhuma", servicoId: "nenhum", comprarAte: "" };

/** Formulário de um material do levantamento. Com `defaults`, abre já na etapa/serviço (ex.: página do serviço). */
export function MaterialDialog({ obra, open, row, defaults, onClose }: { obra: ObraView; open: boolean; row?: MaterialPrevistoRow | undefined; defaults?: { etapaId?: string; servicoId?: string }; onClose: () => void }) {
  const qc = useQueryClient();
  const [v, setV] = useState(vazio);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (row) {
      setV({
        material: row.material,
        unidade: row.unidade || "un",
        modo: row.memoria_calculo ? "formula" : "quantidade",
        quantidade: String(row.quantidade).replace(".", ","),
        formula: row.memoria_calculo,
        perda: String(row.perda ?? 0).replace(".", ","),
        etapaId: row.etapa_id ?? "nenhuma",
        servicoId: row.servico_id ?? "nenhum",
        comprarAte: row.comprar_ate ?? "",
      });
    } else setV({ ...vazio, etapaId: defaults?.etapaId ?? "nenhuma", servicoId: defaults?.servicoId ?? "nenhum" });
  }, [open, row, defaults?.etapaId, defaults?.servicoId]);

  const etapa = obra.etapas.find((e) => e.id === v.etapaId);
  const servico = etapa?.servicos.find((s) => s.id === v.servicoId);
  const qServico = servico?.quantidade ? parseQuantidade(servico.quantidade) : null;
  const perda = Number(v.perda.replace(",", ".")) || 0;
  const base = v.modo === "formula" ? avaliarFormula(v.formula) : parseValorBR(v.quantidade);
  const quantidade = v.modo === "formula" ? quantidadeComPerda(base, perda) : Number.isFinite(base) ? base : null;
  const sugestaoCompra = servico?.inicio ?? etapa?.inicio ?? null;

  const salvar = async () => {
    const erro = !v.material.trim()
      ? "Informe o material."
      : quantidade == null || quantidade < 0
        ? v.modo === "formula" ? "A fórmula não é uma conta válida (use números, + − × ÷ e parênteses)." : "Informe uma quantidade válida."
        : perda < 0 || perda > 100 ? "A perda deve ficar entre 0 e 100%." : null;
    if (erro || quantidade == null) {
      toast.error(erro ?? "Informe uma quantidade válida.");
      return;
    }
    setSaving(true);
    try {
      const input = {
        material: v.material.trim(),
        unidade: v.unidade.trim(),
        quantidade,
        etapa_id: etapa?.id ?? null,
        etapa: etapa?.nome ?? "",
        servico_id: servico?.id ?? null,
        memoria_calculo: v.modo === "formula" ? v.formula.trim() : "",
        perda: v.modo === "formula" ? perda : 0,
        comprar_ate: v.comprarAte || null,
      };
      if (row) await updateMaterialPrevisto(row.id, input);
      else await createMaterialPrevisto(obra.id, input);
      await invalidateMateriais(qc, obra.id);
      toast.success(row ? "Material atualizado." : "Material adicionado ao levantamento.", { description: `${input.material} · ${num(quantidade)} ${input.unidade}` });
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{row ? "Editar material" : "Adicionar material"}</DialogTitle>
          <DialogDescription>
            {row && !row.editado_manual ? "Este material veio da análise de projetos; ao salvar, o ajuste manual passa a valer e não é sobrescrito." : "Levantamento manual: informe a quantidade ou monte a memória de cálculo."}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-3">
            <F label="Etapa">
              <Select value={v.etapaId} onValueChange={(x) => setV({ ...v, etapaId: x, servicoId: "nenhum" })}>
                <SelectTrigger className="h-10 rounded-xl" aria-label="Etapa"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="nenhuma">Sem etapa</SelectItem>
                  {obra.etapas.map((e) => <SelectItem key={e.id} value={e.id}>{e.nome}</SelectItem>)}
                </SelectContent>
              </Select>
            </F>
            <F label="Serviço (opcional)">
              <Select value={v.servicoId} onValueChange={(x) => setV({ ...v, servicoId: x })} disabled={!etapa?.servicos.length}>
                <SelectTrigger className="h-10 rounded-xl" aria-label="Serviço"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="nenhum">Nenhum</SelectItem>
                  {etapa?.servicos.map((s) => <SelectItem key={s.id} value={s.id}>{s.nome}</SelectItem>)}
                </SelectContent>
              </Select>
            </F>
          </div>
          <div className="grid grid-cols-[1fr_110px] gap-3">
            <F label="Material"><Input value={v.material} onChange={(e) => setV({ ...v, material: e.target.value })} placeholder="Ex.: Cimento CP II" aria-label="Material" className="h-10 rounded-xl" /></F>
            <F label="Unidade">
              <Input value={v.unidade} onChange={(e) => setV({ ...v, unidade: e.target.value })} list="unidades-levantamento" aria-label="Unidade" className="h-10 rounded-xl" />
              <datalist id="unidades-levantamento">{UNIDADES.map((u) => <option key={u} value={u} />)}</datalist>
            </F>
          </div>

          <div className="flex gap-1 rounded-xl bg-concrete p-1 text-sm">
            {([["quantidade", "Quantidade direta"], ["formula", "Memória de cálculo"]] as const).map(([m, l]) => (
              <button key={m} type="button" onClick={() => setV({ ...v, modo: m })} className={cn("flex-1 rounded-lg px-3 py-1.5 font-medium transition-colors", v.modo === m ? "bg-card shadow-sm" : "text-muted-foreground")}>
                {m === "formula" && <Calculator className="mr-1 inline size-3.5" />}{l}
              </button>
            ))}
          </div>

          {v.modo === "quantidade" ? (
            <F label="Quantidade"><Input value={v.quantidade} onChange={(e) => setV({ ...v, quantidade: e.target.value })} inputMode="decimal" placeholder="Ex.: 42" aria-label="Quantidade" className="h-10 rounded-xl" /></F>
          ) : (
            <div className="grid gap-3">
              <div className="grid grid-cols-[1fr_90px] gap-3">
                <F label="Fórmula"><Input value={v.formula} onChange={(e) => setV({ ...v, formula: e.target.value })} placeholder="Ex.: 312,4 × 0,25" aria-label="Fórmula" className="h-10 rounded-xl font-mono" /></F>
                <F label="Perda (%)"><Input value={v.perda} onChange={(e) => setV({ ...v, perda: e.target.value })} inputMode="decimal" aria-label="Perda" className="h-10 rounded-xl" /></F>
              </div>
              {qServico?.num != null && (
                <button type="button" onClick={() => setV({ ...v, formula: `${String(qServico.num).replace(".", ",")} × ` })} className="w-fit rounded-lg border border-line px-2.5 py-1 text-xs text-muted-foreground hover:bg-concrete">
                  Usar quantidade do serviço: {servico?.quantidade}
                </button>
              )}
              <p className={cn("rounded-xl px-3 py-2 text-sm", quantidade == null ? "bg-primary/[0.06] text-primary" : "bg-concrete")}>
                {quantidade == null ? "Use números, + − × ÷ e parênteses (vírgula decimal)." : <>Resultado: <b className="tabular-nums">{num(quantidade)} {v.unidade}</b>{perda ? ` (com ${num(perda)}% de perda)` : ""}</>}
              </p>
            </div>
          )}

          <F label="Comprar até (opcional)">
            <div className="flex gap-2">
              <Input type="date" value={v.comprarAte} onChange={(e) => setV({ ...v, comprarAte: e.target.value })} aria-label="Comprar até" className="h-10 rounded-xl" />
              {sugestaoCompra && !v.comprarAte && (
                <Button type="button" variant="outline" className="h-10 shrink-0 rounded-xl text-xs" onClick={() => setV({ ...v, comprarAte: sugestaoCompra })}>Início do serviço ({fmtDate(sugestaoCompra)})</Button>
              )}
            </div>
          </F>
        </div>
        <DialogFooter>
          <Button variant="ghost" className="rounded-xl" onClick={onClose}>Cancelar</Button>
          <Button className="rounded-xl" onClick={salvar} disabled={saving}>{saving ? "Salvando..." : "Salvar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function F({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="grid gap-1.5"><Label className="text-xs text-muted-foreground">{label}</Label>{children}</div>;
}
