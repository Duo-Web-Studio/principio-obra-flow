import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { comprasProjects, costCenters, purchaseCategories, sectors, suppliers } from "@/data/compras-mock";
import { formatBRL } from "@/data/mock";
import { useCompras } from "@/lib/compras-store";
import { paymentMethods, purchaseStatuses, type PaymentMethod, type PurchaseStatus } from "@/types/compras";

interface ItemRow { description: string; quantity: string; unit: string; unitPrice: string }

const emptyItem: ItemRow = { description: "", quantity: "1", unit: "un", unitPrice: "0" };

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <label className="block">
    <span className="mb-1 block text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">{label}</span>
    {children}
  </label>
);

export function NewPurchaseSheet({
  open,
  onOpenChange,
  defaultProjectId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultProjectId?: string;
}) {
  const { addPurchase } = useCompras();
  const [projectId, setProjectId] = useState(defaultProjectId ?? comprasProjects[0]!.id);
  const [sectorId, setSectorId] = useState(sectors[0]!.id);
  const [categoryId, setCategoryId] = useState(purchaseCategories[0]!.id);
  const [supplierId, setSupplierId] = useState(suppliers[0]!.id);
  const [description, setDescription] = useState("");
  const [purchaseDate, setPurchaseDate] = useState("2026-12-02");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("Pix");
  const [status, setStatus] = useState<PurchaseStatus>("Comprada");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [costCenterId, setCostCenterId] = useState("nenhum");
  const [etapaNome, setEtapaNome] = useState("");
  const [notes, setNotes] = useState("");
  const [discount, setDiscount] = useState("0");
  const [freight, setFreight] = useState("0");
  const [otherCosts, setOtherCosts] = useState("0");
  const [items, setItems] = useState<ItemRow[]>([{ ...emptyItem }]);

  const num = (v: string) => Number(v.replace(",", ".")) || 0;
  const subtotal = items.reduce((s, i) => s + num(i.quantity) * num(i.unitPrice), 0);
  const total = subtotal - num(discount) + num(freight) + num(otherCosts);

  const updateItem = (idx: number, patch: Partial<ItemRow>) =>
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));

  const submit = () => {
    const validItems = items.filter((i) => i.description.trim());
    if (!description.trim() || validItems.length === 0) {
      toast.error("Preencha a descrição da compra e ao menos um item.");
      return;
    }
    const purchase = addPurchase({
      projectId,
      sectorId,
      categoryId,
      supplierId,
      description: description.trim(),
      purchaseDate,
      paymentMethod,
      status,
      ...(invoiceNumber.trim() ? { invoiceNumber: invoiceNumber.trim() } : {}),
      ...(costCenterId !== "nenhum" ? { costCenterId } : {}),
      ...(etapaNome.trim() ? { etapaNome: etapaNome.trim() } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
      discount: num(discount),
      freight: num(freight),
      otherCosts: num(otherCosts),
      items: validItems.map((i) => ({
        description: i.description.trim(),
        quantity: num(i.quantity),
        unit: i.unit || "un",
        unitPrice: num(i.unitPrice),
      })),
    });
    toast.success("Compra registrada.", { description: `${purchase.code} · ${formatBRL(purchase.totalValue)}` });
    onOpenChange(false);
    setDescription("");
    setItems([{ ...emptyItem }]);
    setInvoiceNumber("");
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle className="font-display text-2xl">Nova compra</SheetTitle>
          <SheetDescription>Registre a compra e vincule obra, setor, categoria e fornecedor.</SheetDescription>
        </SheetHeader>

        <div className="mt-6 space-y-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Obra">
              <Select value={projectId} onValueChange={setProjectId}>
                <SelectTrigger className="h-10 rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>{comprasProjects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Fornecedor">
              <Select value={supplierId} onValueChange={setSupplierId}>
                <SelectTrigger className="h-10 rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>{suppliers.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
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
            <Field label="Data da compra">
              <Input type="date" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} className="h-10 rounded-xl" />
            </Field>
            <Field label="Forma de pagamento">
              <Select value={paymentMethod} onValueChange={(v) => setPaymentMethod(v as PaymentMethod)}>
                <SelectTrigger className="h-10 rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>{paymentMethods.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Status">
              <Select value={status} onValueChange={(v) => setStatus(v as PurchaseStatus)}>
                <SelectTrigger className="h-10 rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>{purchaseStatuses.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Centro de custo">
              <Select value={costCenterId} onValueChange={setCostCenterId}>
                <SelectTrigger className="h-10 rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="nenhum">Não vincular</SelectItem>
                  {costCenters.map((c) => <SelectItem key={c.id} value={c.id}>{c.code} · {c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Número da nota (opcional)">
              <Input value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)} placeholder="NF 038450" className="h-10 rounded-xl" />
            </Field>
            <Field label="Etapa da obra (opcional)">
              <Input value={etapaNome} onChange={(e) => setEtapaNome(e.target.value)} placeholder="Execução de alvenaria" className="h-10 rounded-xl" />
            </Field>
          </div>

          <Field label="Descrição da compra">
            <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Blocos cerâmicos para o pavimento térreo" className="h-10 rounded-xl" />
          </Field>

          <section>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Itens da compra</p>
              <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setItems((p) => [...p, { ...emptyItem }])}>
                <Plus /> Item
              </Button>
            </div>
            <div className="space-y-2">
              {items.map((item, idx) => (
                <div key={idx} className="grid grid-cols-2 gap-2 rounded-2xl border border-line p-3 sm:grid-cols-[1fr_70px_70px_100px_auto]">
                  <Input value={item.description} onChange={(e) => updateItem(idx, { description: e.target.value })} placeholder="Descrição" className="col-span-2 h-9 rounded-lg sm:col-span-1" aria-label="Descrição do item" />
                  <Input value={item.quantity} onChange={(e) => updateItem(idx, { quantity: e.target.value })} placeholder="Qtd" className="h-9 rounded-lg" aria-label="Quantidade" />
                  <Input value={item.unit} onChange={(e) => updateItem(idx, { unit: e.target.value })} placeholder="Un" className="h-9 rounded-lg" aria-label="Unidade" />
                  <Input value={item.unitPrice} onChange={(e) => updateItem(idx, { unitPrice: e.target.value })} placeholder="Valor un." className="h-9 rounded-lg" aria-label="Valor unitário" />
                  <button
                    onClick={() => setItems((p) => (p.length > 1 ? p.filter((_, i) => i !== idx) : p))}
                    className="grid size-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-concrete hover:text-foreground"
                    aria-label="Remover item"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Desconto"><Input value={discount} onChange={(e) => setDiscount(e.target.value)} className="h-10 rounded-xl" /></Field>
            <Field label="Frete"><Input value={freight} onChange={(e) => setFreight(e.target.value)} className="h-10 rounded-xl" /></Field>
            <Field label="Outros custos"><Input value={otherCosts} onChange={(e) => setOtherCosts(e.target.value)} className="h-10 rounded-xl" /></Field>
          </div>

          <Field label="Observações">
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} className="rounded-xl" placeholder="Informações complementares sobre a compra" />
          </Field>

          <div className="space-y-1 rounded-2xl bg-concrete p-4 text-sm">
            <div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span className="tabular-nums">{formatBRL(subtotal)}</span></div>
            <div className="flex justify-between text-muted-foreground"><span>Desconto</span><span className="tabular-nums">− {formatBRL(num(discount))}</span></div>
            <div className="flex justify-between text-muted-foreground"><span>Frete e outros</span><span className="tabular-nums">{formatBRL(num(freight) + num(otherCosts))}</span></div>
            <div className="flex items-center justify-between border-t border-line pt-2">
              <span className="font-medium">Valor final</span>
              <span className="font-display text-2xl font-bold tabular-nums">{formatBRL(total)}</span>
            </div>
          </div>

          <Button className="w-full rounded-xl" onClick={submit}>Salvar compra</Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
