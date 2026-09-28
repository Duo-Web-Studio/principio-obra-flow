import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createObra, invalidateObras, updateObra, type ObraView } from "@/lib/obras-api";

const empty = { nome: "", local: "", tipo: "", area: "", inicio: "", previsao: "", responsavel: "", custo: "" };

export function ObraFormDialog({ open, onOpenChange, obra, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; obra?: ObraView; onCreated?: (id: string) => void }) {
  const qc = useQueryClient();
  const [form, setForm] = useState(empty);
  const [capa, setCapa] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCapa(null);
    setForm(
      obra
        ? { nome: obra.nome, local: obra.local, tipo: obra.tipo, area: obra.area, inicio: obra.inicio ?? "", previsao: obra.previsao ?? "", responsavel: obra.responsavel, custo: obra.custoPrevisto ? String(obra.custoPrevisto) : "" }
        : empty,
    );
  }, [open, obra]);

  const submit = async () => {
    if (!form.nome.trim()) { toast.error("Informe o nome da obra."); return; }
    if (form.inicio && form.previsao && form.previsao < form.inicio) { toast.error("A previsão de entrega deve ser depois do início."); return; }
    setSaving(true);
    try {
      const input = {
        nome: form.nome.trim(),
        local: form.local.trim(),
        tipo: form.tipo.trim(),
        area: form.area.trim(),
        inicio: form.inicio || null,
        previsao: form.previsao || null,
        responsavel: form.responsavel.trim(),
        custo_previsto: Number(form.custo.replace(/\./g, "").replace(",", ".")) || 0,
      };
      if (obra) {
        await updateObra(obra.id, input, capa);
        toast.success("Obra atualizada.");
      } else {
        const { id } = await createObra(input, capa);
        toast.success("Obra criada.");
        onCreated?.(id);
      }
      await invalidateObras(qc);
      onOpenChange(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
    } finally {
      setSaving(false);
    }
  };

  const f = (k: keyof typeof empty) => ({ value: form[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value }) });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{obra ? "Editar obra" : "Nova obra"}</DialogTitle>
          <DialogDescription>Informações básicas da obra. Etapas e serviços são cadastrados em seguida.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          <Row label="Nome da obra"><Input {...f("nome")} className="h-10 rounded-xl" placeholder="Ex.: Residencial Jardim das Acácias" /></Row>
          <div className="grid gap-4 sm:grid-cols-2">
            <Row label="Local"><Input {...f("local")} className="h-10 rounded-xl" placeholder="Cidade - UF" /></Row>
            <Row label="Tipo"><Input {...f("tipo")} className="h-10 rounded-xl" placeholder="Ex.: Residência unifamiliar" /></Row>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Row label="Área construída"><Input {...f("area")} className="h-10 rounded-xl" placeholder="Ex.: 320 m²" /></Row>
            <Row label="Custo previsto (R$)"><Input {...f("custo")} inputMode="decimal" className="h-10 rounded-xl" placeholder="Ex.: 850000" /></Row>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Row label="Data de início"><Input type="date" {...f("inicio")} className="h-10 rounded-xl" /></Row>
            <Row label="Previsão de entrega"><Input type="date" {...f("previsao")} className="h-10 rounded-xl" /></Row>
          </div>
          <Row label="Responsável"><Input {...f("responsavel")} className="h-10 rounded-xl" placeholder="Ex.: Eng. Carlos Mendes" /></Row>
          <Row label="Foto de capa (opcional)"><Input type="file" accept="image/*" onChange={(e) => setCapa(e.target.files?.[0] ?? null)} className="h-10 rounded-xl" /></Row>
        </div>
        <DialogFooter>
          <Button variant="ghost" className="rounded-xl" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button className="rounded-xl" onClick={submit} disabled={saving}>{saving ? "Salvando..." : obra ? "Salvar" : "Criar obra"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}
