import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { DndContext, PointerSensor, KeyboardSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronDown, GripVertical, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ProgressBar } from "@/components/shared/ProgressBar";
import {
  createEtapa, createServico, deleteEtapa, deleteServico, fmtDate, invalidateObras, materiaisObraQuery, reorderEtapas, updateEtapa, updateServico,
  type EtapaView, type ObraView, type ServicoView,
} from "@/lib/obras-api";
import { cn } from "@/lib/utils";

type EtapaDlg = { mode: "new" } | { mode: "edit"; etapa: EtapaView } | null;
type ServDlg = { mode: "new"; etapa: EtapaView } | { mode: "edit"; servico: ServicoView } | null;
type Del = { kind: "etapa"; id: string; nome: string } | { kind: "servico"; id: string; nome: string } | null;

export function ObraStageList({ obra, canEdit, initialOpen }: { obra: ObraView; canEdit: boolean; initialOpen?: string }) {
  const qc = useQueryClient();
  const [order, setOrder] = useState(obra.etapas.map((e) => e.id));
  const [open, setOpen] = useState<string | null>(initialOpen ?? null);
  const [etapaDlg, setEtapaDlg] = useState<EtapaDlg>(null);
  const [servDlg, setServDlg] = useState<ServDlg>(null);
  const [del, setDel] = useState<Del>(null);
  const { data: materiais = [] } = useQuery(materiaisObraQuery(obra.id));

  useEffect(() => setOrder(obra.etapas.map((e) => e.id)), [obra.etapas]);
  const byId = new Map(obra.etapas.map((e) => [e.id, e]));
  const etapas = order.map((id) => byId.get(id)).filter(Boolean) as EtapaView[];

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    try {
      await fn();
      await invalidateObras(qc);
      if (ok) toast.success(ok);
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
      return false;
    }
  };

  const onDragEnd = (ev: DragEndEvent) => {
    const { active, over } = ev;
    if (!over || active.id === over.id) return;
    const next = arrayMove(order, order.indexOf(String(active.id)), order.indexOf(String(over.id)));
    setOrder(next);
    run(() => reorderEtapas(next), "Ordem das etapas atualizada.");
  };

  return (
    <div className="space-y-3">
      {canEdit && (
        <div className="flex justify-end">
          <Button className="rounded-xl" onClick={() => setEtapaDlg({ mode: "new" })}><Plus /> Nova etapa</Button>
        </div>
      )}
      {!etapas.length && (
        <div className="surface py-16 text-center text-sm text-muted-foreground">
          Nenhuma etapa cadastrada ainda.{canEdit && " Comece criando a primeira etapa da obra."}
        </div>
      )}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={order} strategy={verticalListSortingStrategy}>
          {etapas.map((e, i) => (
            <StageRow
              key={e.id}
              etapa={{ ...e, numero: i + 1 }}
              materiais={materiais.filter((m) => m.etapa_id === e.id)}
              canEdit={canEdit}
              open={open === e.id}
              onToggle={() => setOpen(open === e.id ? null : e.id)}
              onEdit={() => setEtapaDlg({ mode: "edit", etapa: e })}
              onDelete={() => setDel({ kind: "etapa", id: e.id, nome: e.nome })}
              onAddServico={() => setServDlg({ mode: "new", etapa: e })}
              onEditServico={(s) => setServDlg({ mode: "edit", servico: s })}
              onDeleteServico={(s) => setDel({ kind: "servico", id: s.id, nome: s.nome })}
            />
          ))}
        </SortableContext>
      </DndContext>

      <EtapaDialog
        state={etapaDlg}
        onClose={() => setEtapaDlg(null)}
        onSave={async (v) => {
          const ok = etapaDlg?.mode === "edit"
            ? await run(() => updateEtapa(etapaDlg.etapa.id, v), "Etapa atualizada.")
            : await run(() => createEtapa(obra.id, etapas.length, v), "Etapa criada.");
          if (ok) setEtapaDlg(null);
        }}
      />
      <ServicoDialog
        state={servDlg}
        onClose={() => setServDlg(null)}
        onSave={async (v) => {
          const ok = servDlg?.mode === "edit"
            ? await run(() => updateServico(servDlg.servico.id, v), "Serviço atualizado.")
            : servDlg
              ? await run(() => createServico(servDlg.etapa.id, servDlg.etapa.servicos.length, v), "Serviço adicionado.")
              : false;
          if (ok) {
            if (servDlg?.mode === "new") setOpen(servDlg.etapa.id);
            setServDlg(null);
          }
        }}
      />
      <AlertDialog open={!!del} onOpenChange={(o) => !o && setDel(null)}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir {del?.kind === "etapa" ? "etapa" : "serviço"}?</AlertDialogTitle>
            <AlertDialogDescription>
              "{del?.nome}" será removido{del?.kind === "etapa" ? " junto com todos os seus serviços" : ""}. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="rounded-xl"
              onClick={() => {
                if (!del) return;
                run(() => (del.kind === "etapa" ? deleteEtapa(del.id) : deleteServico(del.id)), "Excluído.");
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

function StageRow({ etapa: e, materiais = [], canEdit, open, onToggle, onEdit, onDelete, onAddServico, onEditServico, onDeleteServico }: {
  etapa: EtapaView; materiais?: { id: string; material: string; quantidade: number; unidade: string; comprar_ate: string | null }[]; canEdit: boolean; open: boolean; onToggle: () => void; onEdit: () => void; onDelete: () => void;
  onAddServico: () => void; onEditServico: (s: ServicoView) => void; onDeleteServico: (s: ServicoView) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: e.id, disabled: !canEdit });
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={cn("surface overflow-hidden", isDragging && "z-10 shadow-card-hover")}>
      <div className="flex items-center gap-2 p-4">
        {canEdit && (
          <button {...attributes} {...listeners} className="cursor-grab touch-none text-muted-foreground" aria-label="Arrastar etapa">
            <GripVertical className="size-4" />
          </button>
        )}
        <button onClick={onToggle} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <span className="kpi w-7 text-xl text-muted-foreground">{String(e.numero).padStart(2, "0")}</span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{e.nome}</p>
            <p className="truncate text-xs text-muted-foreground">
              {e.responsavel || "Sem responsável"} · {fmtDate(e.inicio)} — {fmtDate(e.fim)} · {e.servicos.length} serviço(s)
            </p>
          </div>
          <div className="hidden w-32 sm:block">
            <ProgressBar value={e.progresso} size="sm" />
            <p className="mt-1 text-right text-[11px] tabular-nums text-muted-foreground">{e.progresso}% · prev. {e.previsto}%</p>
          </div>
          <StatusBadge status={e.status} className="hidden md:inline-flex" />
          <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
        </button>
        {canEdit && (
          <div className="flex shrink-0">
            <Button size="icon" variant="ghost" className="size-8 rounded-lg" onClick={onEdit} aria-label="Editar etapa"><Pencil className="size-3.5" /></Button>
            <Button size="icon" variant="ghost" className="size-8 rounded-lg" onClick={onDelete} aria-label="Excluir etapa"><Trash2 className="size-3.5" /></Button>
          </div>
        )}
      </div>
      {open && (
        <div className="border-t border-line bg-concrete/30 p-4">
          {!e.servicos.length && <p className="py-3 text-center text-sm text-muted-foreground">Nenhum serviço nesta etapa.</p>}
          <div className="space-y-2">
            {e.servicos.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-card p-3">
                <div className="min-w-0 flex-1 basis-48">
                  <p className="truncate text-sm font-medium"><Link to="/obras/$id/etapas/$etapaId/$servicoId" params={{ id: e.obraId, etapaId: e.id, servicoId: s.id }} className="hover:text-primary hover:underline">{s.nome}</Link>{s.removidoRevisao && <span className="ml-2 rounded-md bg-destructive/10 px-1.5 py-0.5 text-[11px] text-destructive">Removido na revisão</span>}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {fmtDate(s.inicio)} — {fmtDate(s.fim)}{s.responsavel && ` · ${s.responsavel}`}{s.quantidade && ` · ${s.quantidade}`}
                  </p>
                </div>
                <div className="w-28">
                  <ProgressBar value={s.progresso} size="sm" />
                  <p className="mt-1 text-right text-[11px] tabular-nums text-muted-foreground">{s.progresso}%</p>
                </div>
                <StatusBadge status={s.status} />
                {canEdit && (
                  <div className="flex">
                    <Button size="icon" variant="ghost" className="size-8 rounded-lg" onClick={() => onEditServico(s)} aria-label="Editar serviço"><Pencil className="size-3.5" /></Button>
                    <Button size="icon" variant="ghost" className="size-8 rounded-lg" onClick={() => onDeleteServico(s)} aria-label="Excluir serviço"><Trash2 className="size-3.5" /></Button>
                  </div>
                )}
              </div>
            ))}
          </div>
          {materiais.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Materiais previstos ({materiais.length})</p>
              <ul className="divide-y divide-line rounded-xl border border-line bg-card text-sm">
                {materiais.map((m) => (
                  <li key={m.id} className="flex flex-wrap gap-2 px-3 py-2">
                    <span className="min-w-0 flex-1 truncate">{m.material}</span>
                    <span className="tabular-nums">{Number(m.quantidade).toLocaleString("pt-BR")} {m.unidade}</span>
                    {m.comprar_ate && <span className="text-xs text-muted-foreground">comprar até {fmtDate(m.comprar_ate)}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {canEdit && (
            <Button variant="outline" size="sm" className="mt-3 rounded-xl" onClick={onAddServico}><Plus /> Adicionar serviço</Button>
          )}
        </div>
      )}
    </div>
  );
}

function EtapaDialog({ state, onClose, onSave }: { state: EtapaDlg; onClose: () => void; onSave: (v: { nome: string; responsavel: string; inicio: string | null; fim: string | null }) => void }) {
  const [v, setV] = useState({ nome: "", responsavel: "", inicio: "", fim: "" });
  useEffect(() => {
    if (state?.mode === "edit") setV({ nome: state.etapa.nome, responsavel: state.etapa.responsavel, inicio: state.etapa.inicioManual ?? "", fim: state.etapa.fimManual ?? "" });
    else if (state) setV({ nome: "", responsavel: "", inicio: "", fim: "" });
  }, [state]);
  return (
    <Dialog open={!!state} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="rounded-2xl sm:max-w-md">
        <DialogHeader><DialogTitle className="font-display text-2xl">{state?.mode === "edit" ? "Editar etapa" : "Nova etapa"}</DialogTitle></DialogHeader>
        <div className="grid gap-4">
          <F label="Nome"><Input value={v.nome} onChange={(e) => setV({ ...v, nome: e.target.value })} className="h-10 rounded-xl" placeholder="Ex.: Fundação" /></F>
          <F label="Responsável"><Input value={v.responsavel} onChange={(e) => setV({ ...v, responsavel: e.target.value })} className="h-10 rounded-xl" /></F>
          <div className="grid grid-cols-2 gap-3">
            <F label="Início (opcional)"><Input type="date" value={v.inicio} onChange={(e) => setV({ ...v, inicio: e.target.value })} className="h-10 rounded-xl" /></F>
            <F label="Término (opcional)"><Input type="date" value={v.fim} onChange={(e) => setV({ ...v, fim: e.target.value })} className="h-10 rounded-xl" /></F>
          </div>
          <p className="text-xs text-muted-foreground">Sem datas, a etapa usa automaticamente o período dos seus serviços.</p>
        </div>
        <DialogFooter>
          <Button variant="ghost" className="rounded-xl" onClick={onClose}>Cancelar</Button>
          <Button
            className="rounded-xl"
            onClick={() => {
              if (!v.nome.trim()) { toast.error("Informe o nome da etapa."); return; }
              if (v.inicio && v.fim && v.fim < v.inicio) { toast.error("O término deve ser depois do início."); return; }
              onSave({ nome: v.nome.trim(), responsavel: v.responsavel.trim(), inicio: v.inicio || null, fim: v.fim || null });
            }}
          >
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ServicoDialog({ state, onClose, onSave }: { state: ServDlg; onClose: () => void; onSave: (v: { nome: string; inicio: string | null; fim: string | null; progresso: number; responsavel: string; quantidade: string }) => void }) {
  const [v, setV] = useState({ nome: "", inicio: "", fim: "", progresso: 0, responsavel: "", quantidade: "" });
  useEffect(() => {
    if (state?.mode === "edit") {
      const s = state.servico;
      setV({ nome: s.nome, inicio: s.inicio ?? "", fim: s.fim ?? "", progresso: s.progresso, responsavel: s.responsavel, quantidade: s.quantidade });
    } else if (state) setV({ nome: "", inicio: "", fim: "", progresso: 0, responsavel: "", quantidade: "" });
  }, [state]);
  return (
    <Dialog open={!!state} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="rounded-2xl sm:max-w-md">
        <DialogHeader><DialogTitle className="font-display text-2xl">{state?.mode === "edit" ? "Editar serviço" : "Novo serviço"}</DialogTitle></DialogHeader>
        <div className="grid gap-4">
          <F label="Serviço"><Input value={v.nome} onChange={(e) => setV({ ...v, nome: e.target.value })} className="h-10 rounded-xl" placeholder="Ex.: Alvenaria 2º pavimento" /></F>
          <div className="grid grid-cols-2 gap-3">
            <F label="Início"><Input type="date" value={v.inicio} onChange={(e) => setV({ ...v, inicio: e.target.value })} className="h-10 rounded-xl" /></F>
            <F label="Término"><Input type="date" value={v.fim} onChange={(e) => setV({ ...v, fim: e.target.value })} className="h-10 rounded-xl" /></F>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <F label="Responsável"><Input value={v.responsavel} onChange={(e) => setV({ ...v, responsavel: e.target.value })} className="h-10 rounded-xl" /></F>
            <F label="Quantidade"><Input value={v.quantidade} onChange={(e) => setV({ ...v, quantidade: e.target.value })} className="h-10 rounded-xl" placeholder="Ex.: 420 m²" /></F>
          </div>
          <F label={`Andamento: ${v.progresso}%`}>
            <Slider value={[v.progresso]} min={0} max={100} step={5} onValueChange={(x) => setV({ ...v, progresso: x[0] ?? 0 })} />
          </F>
        </div>
        <DialogFooter>
          <Button variant="ghost" className="rounded-xl" onClick={onClose}>Cancelar</Button>
          <Button
            className="rounded-xl"
            onClick={() => {
              if (!v.nome.trim()) { toast.error("Informe o nome do serviço."); return; }
              if (v.inicio && v.fim && v.fim < v.inicio) { toast.error("O término deve ser depois do início."); return; }
              onSave({ nome: v.nome.trim(), inicio: v.inicio || null, fim: v.fim || null, progresso: v.progresso, responsavel: v.responsavel.trim(), quantidade: v.quantidade.trim() });
            }}
          >
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function F({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="grid gap-1.5"><Label className="text-xs text-muted-foreground">{label}</Label>{children}</div>;
}
