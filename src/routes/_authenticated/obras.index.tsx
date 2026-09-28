import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { ProjectCard } from "@/components/features/ProjectCard";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useDemo } from "@/lib/demo-store";

export const Route = createFileRoute("/_authenticated/obras/")({
  head: () => ({
    meta: [
      { title: "Obras — Princípio Gestão de Obras" },
      { name: "description", content: "Todas as obras da Princípio Construtora com progresso, prazo e responsável." },
      { property: "og:title", content: "Obras — Princípio" },
      { property: "og:description", content: "Portfólio de obras em andamento e concluídas." },
    ],
  }),
  component: Page,
});

function Page() {
  const { obras, addObra } = useDemo();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ nome: "", local: "", area: "", inicio: "", previsao: "", responsavel: "Eng. Carlos Mendes" });

  const submit = () => {
    if (!form.nome || !form.local) {
      toast.error("Informe ao menos o nome e o local da obra.");
      return;
    }
    setSaving(true);
    setTimeout(() => {
      addObra({ ...form, tipo: "Edifício Residencial", area: form.area || "—", inicio: form.inicio || "—", previsao: form.previsao || "—" });
      setSaving(false);
      setOpen(false);
      setForm({ nome: "", local: "", area: "", inicio: "", previsao: "", responsavel: "Eng. Carlos Mendes" });
      toast.success("Obra criada.", { description: `${form.nome} foi adicionada ao portfólio.` });
    }, 700);
  };

  return (
    <div>
      <PageHeader
        title="Obras"
        description="Portfólio de obras da Princípio Construtora."
        actions={
          <Button className="rounded-xl" onClick={() => setOpen(true)}>
            <Plus /> Nova obra
          </Button>
        }
      />
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {obras.map((o, i) => (
          <ProjectCard key={o.id} obra={o} delay={i * 0.06} />
        ))}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="rounded-2xl sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">Nova obra</DialogTitle>
            <DialogDescription>Cadastre as informações básicas. Você poderá adicionar projetos e etapas em seguida.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <Field label="Nome da obra" value={form.nome} onChange={(v) => setForm({ ...form, nome: v })} placeholder="Ex.: Residencial Jardim das Acácias" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Local" value={form.local} onChange={(v) => setForm({ ...form, local: v })} placeholder="Cidade - UF" />
              <Field label="Área construída" value={form.area} onChange={(v) => setForm({ ...form, area: v })} placeholder="Ex.: 3.200 m²" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Data de início" value={form.inicio} onChange={(v) => setForm({ ...form, inicio: v })} placeholder="DD/MM/AAAA" />
              <Field label="Previsão de entrega" value={form.previsao} onChange={(v) => setForm({ ...form, previsao: v })} placeholder="DD/MM/AAAA" />
            </div>
            <Field label="Responsável" value={form.responsavel} onChange={(v) => setForm({ ...form, responsavel: v })} />
          </div>
          <DialogFooter>
            <Button variant="ghost" className="rounded-xl" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button className="rounded-xl" onClick={submit} disabled={saving}>{saving ? "Criando..." : "Criar obra"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Field({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="grid gap-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="h-10 rounded-xl" />
    </div>
  );
}
