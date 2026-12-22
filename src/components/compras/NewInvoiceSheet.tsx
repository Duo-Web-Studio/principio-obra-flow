import { useEffect, useState } from "react";
import { UploadCloud } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { parseValorBR, purchaseCategories, sectors, valorParaCampo } from "@/lib/compras-config";
import { useCompras } from "@/lib/compras-store";
import { todayISO } from "@/lib/obras-api";
import { SupplierField } from "./SupplierField";

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <label className="block">
    <span className="mb-1 block text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">{label}</span>
    {children}
  </label>
);

export function NewInvoiceSheet({
  open,
  onOpenChange,
  defaultProjectId,
  purchaseId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultProjectId?: string;
  purchaseId?: string;
}) {
  const { addInvoice, projects, purchases } = useCompras();
  const [projectId, setProjectId] = useState(defaultProjectId ?? "");
  const [sectorId, setSectorId] = useState(sectors[0]!.id);
  const [categoryId, setCategoryId] = useState(purchaseCategories[0]!.id);
  const [supplierId, setSupplierId] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [issueDate, setIssueDate] = useState(todayISO());
  const [value, setValue] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  // Nota de uma compra: herda obra, setor, categoria, fornecedor e valor da compra.
  const compra = purchaseId ? purchases.find((p) => p.id === purchaseId) : undefined;
  useEffect(() => {
    if (!open) return;
    if (compra) {
      setProjectId(compra.projectId);
      setSectorId(compra.sectorId);
      setCategoryId(compra.categoryId);
      setSupplierId(compra.supplierId);
      setValue(valorParaCampo(compra.totalValue));
      if (compra.invoiceNumber) setInvoiceNumber(compra.invoiceNumber);
    } else if (defaultProjectId) setProjectId(defaultProjectId);
  }, [open, compra, defaultProjectId]);
  useEffect(() => {
    if (!projectId && projects[0]) setProjectId(projects[0].id);
  }, [projectId, projects]);

  const submit = async () => {
    const valor = parseValorBR(value);
    if (!invoiceNumber.trim() || !value.trim() || !Number.isFinite(valor) || valor < 0) {
      toast.error("Informe o número e o valor da nota fiscal.");
      return;
    }
    if (!projectId || !supplierId) {
      toast.error("Selecione a obra e o fornecedor.");
      return;
    }
    setSaving(true);
    try {
      await addInvoice({
        projectId,
        sectorId,
        categoryId,
        supplierId,
        invoiceNumber: invoiceNumber.trim(),
        issueDate,
        value: valor,
        file,
        ...(purchaseId ? { purchaseId } : {}),
      });
      toast.success("Nota fiscal arquivada.", { description: invoiceNumber.trim() });
      onOpenChange(false);
      setInvoiceNumber("");
      setValue("");
      setFile(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível arquivar a nota.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle className="font-display text-2xl">Arquivar nota fiscal</SheetTitle>
          <SheetDescription>Organize a nota por obra, setor, categoria e fornecedor.</SheetDescription>
        </SheetHeader>

        <div className="mt-6 space-y-4">
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-concrete/40 px-6 py-10 text-center transition-colors hover:border-primary/50 hover:bg-primary/[0.04]">
            <UploadCloud className="size-7 text-primary" />
            <span className="text-sm font-medium">{file?.name || "Clique para selecionar o arquivo"}</span>
            <span className="text-xs text-muted-foreground">PDF, XML, JPG ou PNG</span>
            <input
              type="file"
              className="hidden"
              accept=".pdf,.xml,.jpg,.jpeg,.png"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Número da nota">
              <Input value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)} placeholder="NF 038450" className="h-10 rounded-xl" />
            </Field>
            <Field label="Data de emissão">
              <Input type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} className="h-10 rounded-xl" />
            </Field>
            <Field label="Valor total">
              <Input value={value} onChange={(e) => setValue(e.target.value)} placeholder="12500" className="h-10 rounded-xl" />
            </Field>
            <Field label="Fornecedor">
              <SupplierField value={supplierId} onChange={setSupplierId} />
            </Field>
            <Field label="Obra">
              <Select value={projectId} onValueChange={setProjectId}>
                <SelectTrigger className="h-10 rounded-xl"><SelectValue placeholder={projects.length ? "Selecione" : "Cadastre uma obra"} /></SelectTrigger>
                <SelectContent>{projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Setor">
              <Select value={sectorId} onValueChange={setSectorId}>
                <SelectTrigger className="h-10 rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>{sectors.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Categoria">
              <Select value={categoryId} onValueChange={setCategoryId}>
                <SelectTrigger className="h-10 rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>{purchaseCategories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
          </div>

          <Button className="w-full rounded-xl" onClick={submit} disabled={saving}>{saving ? "Enviando..." : "Arquivar nota fiscal"}</Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
