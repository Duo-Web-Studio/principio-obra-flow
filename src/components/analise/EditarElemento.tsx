import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { criarElemento, historicoElementoQuery, revisarElemento, type EdicaoElemento, type Elemento } from "@/lib/ia/ia-api";
import { avaliarFormula, quantidadeComPerda } from "@/lib/ia/formula";

type Mem = { formula: string; medidas: string; descontos: string; perda: number; origem_ref?: string };
const ACOES: Record<string, string> = { corrigido: "Editado", aprovado: "Aprovado", rejeitado: "Rejeitado", removido: "Excluído", restaurado: "Restaurado", adicionado: "Adicionado manualmente" };

/** Edita um item da análise (ou cria um novo quando `el` é null), incluindo a memória de cálculo. */
export function EditarElemento({ el, versaoId, onClose, onSaved }: { el: Elemento | null; versaoId: string; onClose: () => void; onSaved: () => void }) {
  const mem0 = (el?.memoria_calculo as Mem | null) ?? null;
  const [f, setF] = useState({
    categoria: el?.categoria ?? "material",
    nome: el?.nome ?? "", unidade: el?.unidade ?? "", etapa: el?.etapa ?? "", pavimento: el?.pavimento ?? "", ambiente: el?.ambiente ?? "",
    disciplina: el?.disciplina ?? "", observacao: el?.observacao ?? "",
    quantidade: el?.quantidade != null ? String(el.quantidade).replace(".", ",") : "",
    formula: mem0?.formula ?? "", medidas: mem0?.medidas ?? "", descontos: mem0?.descontos ?? "", perda: mem0?.perda != null ? String(Math.round(mem0.perda * 1000) / 10).replace(".", ",") : "0",
  });
  const [salvando, setSalvando] = useState(false);
  const { data: historico = [] } = useQuery({ ...historicoElementoQuery(el?.id ?? ""), enabled: !!el });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  const calculado = quantidadeComPerda(avaliarFormula(f.formula), Number(f.perda.replace(",", ".")));
  const mudouMemoria = f.formula !== (mem0?.formula ?? "") || f.medidas !== (mem0?.medidas ?? "") || f.descontos !== (mem0?.descontos ?? "") || f.perda !== String(Math.round((mem0?.perda ?? 0) * 1000) / 10).replace(".", ",");

  const salvar = async () => {
    if (!f.nome.trim()) { toast.error("Informe o nome do item."); return; }
    const q = f.quantidade.trim() ? Number(f.quantidade.replace(/\./g, "").replace(",", ".")) : null;
    if (q != null && !Number.isFinite(q)) { toast.error("Quantidade inválida."); return; }
    const dados: EdicaoElemento = {
      nome: f.nome.trim(), quantidade: q, unidade: f.unidade.trim(), etapa: f.etapa.trim(), pavimento: f.pavimento.trim(), ambiente: f.ambiente.trim(),
      disciplina: f.disciplina.trim(), observacao: f.observacao.trim(),
      ...(mudouMemoria || !el ? { memoria_calculo: f.formula.trim() || f.medidas.trim() ? { formula: f.formula.trim(), medidas: f.medidas.trim(), descontos: f.descontos.trim(), perda: (Number(f.perda.replace(",", ".")) || 0) / 100, origem_ref: mem0?.origem_ref ?? "" } : null } : {}),
    };
    setSalvando(true);
    try {
      if (el) await revisarElemento(el, "corrigido", dados);
      else await criarElemento(versaoId, f.categoria, dados);
      toast.success(el ? "Item atualizado." : "Item adicionado.");
      onSaved();
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl sm:max-w-2xl">
        <DialogHeader><DialogTitle>{el ? "Editar item" : "Adicionar item"}</DialogTitle></DialogHeader>
        <div className="grid gap-3">
          {!el && (
            <div className="grid gap-1.5">
              <Label>Categoria</Label>
              <Select value={f.categoria} onValueChange={(v) => setF({ ...f, categoria: v })}>
                <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="material">Material</SelectItem><SelectItem value="servico">Serviço</SelectItem><SelectItem value="elemento">Elemento</SelectItem></SelectContent>
              </Select>
            </div>
          )}
          <div className="grid gap-1.5"><Label>Nome</Label><Input aria-label="Nome" value={f.nome} onChange={set("nome")} className="rounded-xl" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5"><Label>Quantidade</Label><Input aria-label="Quantidade" value={f.quantidade} onChange={set("quantidade")} inputMode="decimal" className="rounded-xl" /></div>
            <div className="grid gap-1.5"><Label>Unidade</Label><Input aria-label="Unidade" value={f.unidade} onChange={set("unidade")} placeholder="m², m³, un" className="rounded-xl" /></div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="grid gap-1.5"><Label>Etapa</Label><Input aria-label="Etapa" value={f.etapa} onChange={set("etapa")} className="rounded-xl" /></div>
            <div className="grid gap-1.5"><Label>Pavimento</Label><Input aria-label="Pavimento" value={f.pavimento} onChange={set("pavimento")} className="rounded-xl" /></div>
            <div className="grid gap-1.5"><Label>Ambiente</Label><Input aria-label="Ambiente" value={f.ambiente} onChange={set("ambiente")} className="rounded-xl" /></div>
            <div className="grid gap-1.5"><Label>Disciplina</Label><Input aria-label="Disciplina" value={f.disciplina} onChange={set("disciplina")} className="rounded-xl" /></div>
          </div>

          <div className="rounded-xl border border-line p-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Memória de cálculo</p>
            <div className="grid gap-3">
              <div className="grid gap-1.5"><Label>Fórmula</Label><Input aria-label="Fórmula" value={f.formula} onChange={set("formula")} placeholder="Ex.: 12 × 2,8 − 1,6" className="rounded-xl font-mono" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1.5"><Label>Medidas</Label><Input aria-label="Medidas" value={f.medidas} onChange={set("medidas")} className="rounded-xl" /></div>
                <div className="grid gap-1.5"><Label>Descontos</Label><Input aria-label="Descontos" value={f.descontos} onChange={set("descontos")} className="rounded-xl" /></div>
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <div className="grid w-28 gap-1.5"><Label>Perda (%)</Label><Input aria-label="Perda (%)" value={f.perda} onChange={set("perda")} inputMode="decimal" className="rounded-xl" /></div>
                {calculado != null ? (
                  <Button type="button" variant="outline" className="rounded-xl" onClick={() => setF({ ...f, quantidade: String(calculado).replace(".", ",") })}>
                    Usar resultado: {calculado.toLocaleString("pt-BR")} {f.unidade}
                  </Button>
                ) : f.formula.trim() ? <p className="pb-2 text-xs text-muted-foreground">A fórmula não é uma conta; digite a quantidade à mão.</p> : null}
              </div>
            </div>
          </div>

          <div className="grid gap-1.5"><Label>Observação</Label><Input aria-label="Observação" value={f.observacao} onChange={set("observacao")} placeholder="Motivo da alteração ou nota técnica" className="rounded-xl" /></div>
          {el?.modelo_fontes[0]?.trecho && <p className="rounded-xl bg-concrete/50 p-3 text-xs text-muted-foreground">Origem no projeto: “{el.modelo_fontes[0].trecho}”</p>}

          {el && historico.length > 0 && (
            <div>
              <p className="mb-1 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Histórico</p>
              <ul className="divide-y divide-line rounded-xl border border-line text-xs">
                {historico.map((h) => {
                  const a = (h.antes ?? {}) as Record<string, unknown>;
                  const d = (h.depois ?? {}) as Record<string, unknown>;
                  const mud = Object.keys(d).filter((k) => !["status_revisao", "confianca", "editado_manual"].includes(k) && JSON.stringify(a[k] ?? null) !== JSON.stringify(d[k] ?? null));
                  return (
                    <li key={h.id} className="px-3 py-2">
                      <p><b>{ACOES[h.acao] ?? h.acao}</b> · {h.autor || "Equipe"} · {new Date(h.created_at).toLocaleString("pt-BR")}</p>
                      {mud.map((k) => <p key={k} className="text-muted-foreground">{k}: {fmt(a[k])} → {fmt(d[k])}</p>)}
                      {h.observacao && <p className="text-muted-foreground">{h.observacao}</p>}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={salvar} disabled={salvando}>{el ? "Salvar alterações" : "Adicionar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const fmt = (v: unknown) => (v == null || v === "" ? "—" : typeof v === "object" ? ((v as Mem).formula || "memória") : String(v));
