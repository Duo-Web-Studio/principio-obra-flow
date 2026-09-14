import { useState } from "react";
import { UploadCloud } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { comprasProjects, purchaseCategories, sectors, suppliers } from "@/data/compras-mock";
import { useCompras } from "@/lib/compras-store";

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
  const { addInvoice } = useCompras();
  const [projectId, setProjectId] = useState(defaultProjectId ?? comprasProjects[0]!.id);
  const [sectorId, setSectorId] = useState(sectors[0]!.id);
  const [categoryId, setCategoryId] = useState(purchaseCategories[0]!.id);
  const [supplierId, setSupplierId] = useState(suppliers[0]!.id);
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [issueDate, setIssueDate] = useState("2026-12-02");
  const [value, setValue] = useState("");
  const [fileName, setFileName] = useState("");

  const submit = () => {
    if (!invoiceNumber.trim() || !value.trim()) {
      toast.error("Informe o número e o valor da nota fiscal.");
      return;
    }
    addInvoice({
      projectId,
      sectorId,
      categoryId,
      supplierId,
      invoiceNumber: invoiceNumber.trim(),
      issueDate,
      value: Number(value.replace(",", ".")) || 0,
      fileName: fileName || `${invoiceNumber.trim().replace(/ /g, "_")}.pdf`,
      ...(purchaseId ? { purchaseId } : {}),
    });
    toast.success("Nota fiscal arquivada.", { description: invoiceNumber.trim() });
    onOpenChange(false);
    setInvoiceNumber("");
    setValue("");
    setFileName("");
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
            <span className="text-sm font-medium">{fileName || "Arraste o arquivo ou clique para selecionar"}</span>
            <span className="text-xs text-muted-foreground">PDF, XML, JPG ou PNG</span>
            <input
              type="file"
              className="hidden"
              accept=".pdf,.xml,.jpg,.jpeg,.png"
              onChange={(e) => setFileName(e.target.files?.[0]?.name ?? "")}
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
              <Select value={supplierId} onValueChange={setSupplierId}>
                <SelectTrigger className="h-10 rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>{suppliers.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Obra">
              <Select value={projectId} onValueChange={setProjectId}>
                <SelectTrigger className="h-10 rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>{comprasProjects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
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

          <Button className="w-full rounded-xl" onClick={submit}>Arquivar nota fiscal</Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
