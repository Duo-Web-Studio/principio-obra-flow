import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useCompras } from "@/lib/compras-store";

/** Seleção de fornecedor com cadastro rápido de um novo. */
export function SupplierField({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { suppliers, addSupplier } = useCompras();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: "", cnpj: "", phone: "", email: "" });

  const salvar = async () => {
    if (!form.name.trim()) {
      toast.error("Informe o nome do fornecedor.");
      return;
    }
    setSaving(true);
    try {
      const s = await addSupplier(form);
      onChange(s.id);
      toast.success("Fornecedor cadastrado.", { description: s.name });
      setOpen(false);
      setForm({ name: "", cnpj: "", phone: "", email: "" });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível cadastrar o fornecedor.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex gap-2">
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="h-10 min-w-0 flex-1 rounded-xl" aria-label="Fornecedor">
          <SelectValue placeholder={suppliers.length ? "Selecione" : "Cadastre um fornecedor"} />
        </SelectTrigger>
        <SelectContent>{suppliers.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
      </Select>
      <Button type="button" variant="outline" size="icon" className="size-10 shrink-0 rounded-xl" onClick={() => setOpen(true)} aria-label="Novo fornecedor">
        <Plus />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="rounded-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">Novo fornecedor</DialogTitle>
            <DialogDescription>Os dados aparecem no histórico do fornecedor e nas compras.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Nome" aria-label="Nome do fornecedor" className="h-10 rounded-xl" />
            <Input value={form.cnpj} onChange={(e) => setForm({ ...form, cnpj: e.target.value })} placeholder="CNPJ (opcional)" aria-label="CNPJ" className="h-10 rounded-xl" />
            <div className="grid grid-cols-2 gap-3">
              <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Telefone" aria-label="Telefone" className="h-10 rounded-xl" />
              <Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="E-mail" aria-label="E-mail" className="h-10 rounded-xl" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" className="rounded-xl" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button className="rounded-xl" onClick={salvar} disabled={saving}>{saving ? "Salvando..." : "Cadastrar"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
