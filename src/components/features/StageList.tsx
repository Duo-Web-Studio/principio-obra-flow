import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { DndContext, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, GripVertical, Pencil, Plus, Trash2, ArrowUpRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { useDemo } from "@/lib/demo-store";
import type { Etapa } from "@/data/mock";
import { cn } from "@/lib/utils";

export function StageList({ initialOpen, obraId = "residencial-aurora" }: { initialOpen?: string; obraId?: string }) {
  const { etapas, setEtapas, addEtapa, updateEtapa, removeEtapa, addServico } = useDemo();
  const [open, setOpen] = useState<string | null>(initialOpen ?? "alvenaria");
  const [editing, setEditing] = useState<Etapa | null>(null);
  const [creating, setCreating] = useState(false);
  const [removing, setRemoving] = useState<Etapa | null>(null);
  const [addingServico, setAddingServico] = useState<Etapa | null>(null);
  const [form, setForm] = useState({ nome: "", responsavel: "" });
  const [servForm, setServForm] = useState({ nome: "", inicio: "", fim: "", responsavel: "", quantidade: "" });

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const onDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const from = etapas.findIndex((x) => x.id === active.id);
    const to = etapas.findIndex((x) => x.id === over.id);
    setEtapas(arrayMove(etapas, from, to));
    toast.success("Ordem das etapas atualizada.");
  };

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Arraste pela alça <GripVertical className="inline size-3.5 align-text-bottom" /> para reordenar. Cada obra pode ter etapas diferentes.
        </p>
        <Button className="rounded-xl" onClick={() => { setForm({ nome: "", responsavel: "" }); setCreating(true); }}>
          <Plus /> Adicionar etapa
        </Button>
      </div>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={etapas.map((e) => e.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-2.5">
            {etapas.map((e) => (
              <SortableStage
                key={e.id}
                etapa={e}
                obraId={obraId}
                open={open === e.id}
                onToggle={() => setOpen(open === e.id ? null : e.id)}
                onEdit={() => { setForm({ nome: e.nome, responsavel: e.responsavel }); setEditing(e); }}
                onRemove={() => setRemoving(e)}
                onAddServico={() => { setServForm({ nome: "", inicio: "", fim: "", responsavel: e.responsavel, quantidade: "" }); setAddingServico(e); }}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      {/* create / edit etapa */}
      <Dialog open={creating || !!editing} onOpenChange={(o) => { if (!o) { setCreating(false); setEditing(null); } }}>
        <DialogContent className="rounded-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">{editing ? "Editar etapa" : "Nova etapa"}</DialogTitle>
            <DialogDescription>Defina o nome e a equipe responsável.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-1.5"><Label className="text-xs text-muted-foreground">Nome da etapa</Label><Input className="h-10 rounded-xl" value={form.nome} onChange={(ev) => setForm({ ...form, nome: ev.target.value })} placeholder="Ex.: Esquadrias" /></div>
            <div className="grid gap-1.5"><Label className="text-xs text-muted-foreground">Responsável</Label><Input className="h-10 rounded-xl" value={form.responsavel} onChange={(ev) => setForm({ ...form, responsavel: ev.target.value })} placeholder="Ex.: Equipe de Esquadrias" /></div>
          </div>
          <DialogFooter>
            <Button variant="ghost" className="rounded-xl" onClick={() => { setCreating(false); setEditing(null); }}>Cancelar</Button>
            <Button
              className="rounded-xl"
              onClick={() => {
                if (!form.nome) { toast.error("Informe o nome da etapa."); return; }
                if (editing) { updateEtapa(editing.id, form); toast.success("Etapa atualizada."); }
                else { addEtapa(form.nome, form.responsavel || "A definir"); toast.success("Etapa adicionada."); }
                setCreating(false); setEditing(null);
              }}
            >
              {editing ? "Salvar" : "Adicionar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* remove */}
      <AlertDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-2xl">Excluir etapa?</AlertDialogTitle>
            <AlertDialogDescription>"{removing?.nome}" e seus {removing?.servicos.length ?? 0} serviços serão removidos do planejamento desta obra.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">Cancelar</AlertDialogCancel>
            <AlertDialogAction className="rounded-xl" onClick={() => { if (removing) { removeEtapa(removing.id); toast.success("Etapa excluída."); } }}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* add servico */}
      <Dialog open={!!addingServico} onOpenChange={(o) => !o && setAddingServico(null)}>
        <DialogContent className="rounded-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">Adicionar serviço</DialogTitle>
            <DialogDescription>Etapa: {addingServico?.nome}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <F label="Serviço" v={servForm.nome} set={(v) => setServForm({ ...servForm, nome: v })} ph="Ex.: Alvenaria 4º pavimento" />
            <div className="grid grid-cols-2 gap-3">
              <F label="Data início" v={servForm.inicio} set={(v) => setServForm({ ...servForm, inicio: v })} ph="DD/MM/AAAA" />
              <F label="Data final" v={servForm.fim} set={(v) => setServForm({ ...servForm, fim: v })} ph="DD/MM/AAAA" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <F label="Responsável" v={servForm.responsavel} set={(v) => setServForm({ ...servForm, responsavel: v })} />
              <F label="Quantidade" v={servForm.quantidade} set={(v) => setServForm({ ...servForm, quantidade: v })} ph="Ex.: 275 m²" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" className="rounded-xl" onClick={() => setAddingServico(null)}>Cancelar</Button>
            <Button className="rounded-xl" onClick={() => {
              if (!servForm.nome || !addingServico) { toast.error("Informe o nome do serviço."); return; }
              addServico(addingServico.id, { ...servForm, inicio: servForm.inicio || "—", fim: servForm.fim || "—", quantidade: servForm.quantidade || "—", progresso: 0, status: "Não iniciado" });
              toast.success("Serviço adicionado.");
              setAddingServico(null);
            }}>Adicionar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function F({ label, v, set, ph }: { label: string; v: string; set: (v: string) => void; ph?: string }) {
  return (
    <div className="grid gap-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Input className="h-10 rounded-xl" value={v} onChange={(e) => set(e.target.value)} placeholder={ph} />
    </div>
  );
}

function SortableStage({ etapa, obraId, open, onToggle, onEdit, onRemove, onAddServico }: {
  etapa: Etapa; obraId: string; open: boolean; onToggle: () => void; onEdit: () => void; onRemove: () => void; onAddServico: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: etapa.id });
  const style = { transform: CSS.Transform.toString(transform), transition };

  return (
    <div ref={setNodeRef} style={style} className={cn("surface overflow-hidden transition-shadow", isDragging && "z-20 shadow-pop ring-1 ring-primary/40")}>
      <div className="flex items-center gap-2 px-3 py-3 sm:gap-3 sm:px-4">
        <button {...attributes} {...listeners} className="cursor-grab touch-none rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-concrete hover:text-foreground active:cursor-grabbing" aria-label="Reordenar etapa">
          <GripVertical className="size-4" />
        </button>
        <span className="kpi w-8 text-2xl text-muted-foreground/70">{String(etapa.numero).padStart(2, "0")}</span>
        <button onClick={onToggle} className="flex min-w-0 flex-1 items-center gap-4 text-left">
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-lg font-bold leading-tight">{etapa.nome}</p>
            <p className="truncate text-xs text-muted-foreground">{etapa.responsavel} · {etapa.servicos.length} serviços</p>
          </div>
          <div className="hidden w-40 items-center gap-3 md:flex">
            <ProgressBar value={etapa.progresso} size="sm" tone={etapa.status === "Concluído" ? "neutral" : "primary"} />
            <span className="w-10 text-right font-display text-lg font-bold tabular-nums">{etapa.progresso}%</span>
          </div>
          <StatusBadge status={etapa.status} className="hidden sm:inline-flex" />
          <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform duration-200", open && "rotate-180")} />
        </button>
        <div className="hidden items-center gap-0.5 sm:flex">
          <button onClick={onEdit} className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-concrete hover:text-foreground" aria-label="Editar etapa"><Pencil className="size-4" /></button>
          <button onClick={onRemove} className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive" aria-label="Excluir etapa"><Trash2 className="size-4" /></button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25, ease: "easeInOut" }} className="overflow-hidden">
            <div className="border-t border-line bg-concrete/30 px-4 py-4 sm:px-6">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Serviços</p>
                <Button size="sm" variant="outline" className="rounded-lg" onClick={onAddServico}><Plus /> Adicionar serviço</Button>
              </div>
              {etapa.servicos.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border py-8 text-center text-sm text-muted-foreground">Nenhum serviço nesta etapa ainda.</div>
              ) : (
                <div className="overflow-hidden rounded-xl border border-line bg-card">
                  <table className="w-full text-sm">
                    <thead className="hidden md:table-header-group">
                      <tr className="text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        <th className="px-4 py-2.5">Serviço</th>
                        <th className="px-4 py-2.5">Início</th>
                        <th className="px-4 py-2.5">Término</th>
                        <th className="px-4 py-2.5">Quantidade</th>
                        <th className="px-4 py-2.5">Responsável</th>
                        <th className="w-44 px-4 py-2.5">Progresso</th>
                        <th className="px-4 py-2.5" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {etapa.servicos.map((s) => (
                        <tr key={s.id} className="transition-colors hover:bg-concrete/40">
                          <td className="px-4 py-3 font-medium">
                            <Link to="/obras/$id/etapas/$etapaId/$servicoId" params={{ id: obraId, etapaId: etapa.id, servicoId: s.id }} className="group inline-flex items-center gap-1 hover:text-primary">
                              {s.nome}<ArrowUpRight className="size-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
                            </Link>
                            <p className="text-xs text-muted-foreground md:hidden">{s.inicio} — {s.fim} · {s.quantidade}</p>
                          </td>
                          <td className="hidden px-4 py-3 tabular-nums text-muted-foreground md:table-cell">{s.inicio}</td>
                          <td className="hidden px-4 py-3 tabular-nums text-muted-foreground md:table-cell">{s.fim}</td>
                          <td className="hidden px-4 py-3 tabular-nums md:table-cell">{s.quantidade}</td>
                          <td className="hidden px-4 py-3 text-muted-foreground md:table-cell">{s.responsavel}</td>
                          <td className="px-4 py-3"><div className="flex items-center gap-2"><ProgressBar value={s.progresso} size="sm" tone={s.progresso === 100 ? "neutral" : "primary"} /><span className="w-9 text-right text-xs font-semibold tabular-nums">{s.progresso}%</span></div></td>
                          <td className="hidden px-4 py-3 md:table-cell"><StatusBadge status={s.status} dot={false} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
