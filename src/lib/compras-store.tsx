import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import {
  comprasAlerts,
  comprasProjects,
  costCenters,
  formatDate,
  purchaseCategories,
  sectors,
  seedDocuments,
  seedHistory,
  seedInvoices,
  seedPendencies,
  seedPurchaseItems,
  seedPurchases,
  suppliers,
} from "@/data/compras-mock";
import type {
  Invoice,
  Pendency,
  Purchase,
  PurchaseDocument,
  PurchaseHistoryEntry,
  PurchaseItem,
} from "@/types/compras";

export interface NewPurchaseInput {
  projectId: string;
  sectorId: string;
  categoryId: string;
  supplierId: string;
  description: string;
  purchaseDate: string;
  paymentMethod: Purchase["paymentMethod"];
  status: Purchase["status"];
  invoiceNumber?: string;
  orderNumber?: string;
  costCenterId?: string;
  etapaNome?: string;
  notes?: string;
  discount: number;
  freight: number;
  otherCosts: number;
  items: { description: string; quantity: number; unit: string; unitPrice: number }[];
}

export interface NewInvoiceInput {
  projectId: string;
  sectorId: string;
  categoryId: string;
  supplierId: string;
  invoiceNumber: string;
  issueDate: string;
  value: number;
  fileName: string;
  purchaseId?: string;
}

interface ComprasContextValue {
  purchases: Purchase[];
  items: PurchaseItem[];
  invoices: Invoice[];
  documents: PurchaseDocument[];
  history: PurchaseHistoryEntry[];
  pendencies: Pendency[];
  addPurchase: (input: NewPurchaseInput) => Purchase;
  addInvoice: (input: NewInvoiceInput) => Invoice;
  markAsPaid: (purchaseId: string) => void;
  linkStage: (purchaseId: string, etapaNome: string) => void;
  duplicatePurchase: (purchaseId: string) => Purchase | undefined;
  deletePurchase: (purchaseId: string) => void;
  resolvePendency: (pendencyId: string) => void;
  itemsOf: (purchaseId: string) => PurchaseItem[];
  documentsOf: (purchaseId: string) => PurchaseDocument[];
  historyOf: (purchaseId: string) => PurchaseHistoryEntry[];
  invoiceOf: (purchaseId: string) => Invoice | undefined;
}

const ComprasContext = createContext<ComprasContextValue | null>(null);

const round2 = (v: number) => Math.round(v * 100) / 100;
const todayISO = "2026-12-02";

export function ComprasProvider({ children }: { children: ReactNode }) {
  const [purchases, setPurchases] = useState<Purchase[]>(seedPurchases);
  const [items, setItems] = useState<PurchaseItem[]>(seedPurchaseItems);
  const [invoices, setInvoices] = useState<Invoice[]>(seedInvoices);
  const [documents, setDocuments] = useState<PurchaseDocument[]>(seedDocuments);
  const [history, setHistory] = useState<PurchaseHistoryEntry[]>(seedHistory);
  const [pendencies, setPendencies] = useState<Pendency[]>(seedPendencies);

  const log = useCallback((purchaseId: string, description: string, user = "Carlos Mendes") => {
    setHistory((h) => [
      { id: `${purchaseId}-h-${h.length + 1}`, purchaseId, at: `${formatDate(todayISO)} 09:00`, user, description },
      ...h,
    ]);
  }, []);

  const addPurchase = useCallback(
    (input: NewPurchaseInput) => {
      const seq = 900 + purchases.length;
      const id = `cmp-${seq}`;
      const code = `CMP-${String(seq).padStart(5, "0")}`;
      const newItems: PurchaseItem[] = input.items.map((it, idx) => ({
        id: `${id}-item-${idx + 1}`,
        purchaseId: id,
        description: it.description,
        quantity: it.quantity,
        unit: it.unit,
        unitPrice: it.unitPrice,
        totalPrice: round2(it.quantity * it.unitPrice),
      }));
      const subtotal = round2(newItems.reduce((s, it) => s + it.totalPrice, 0));
      const purchase: Purchase = {
        id,
        code,
        projectId: input.projectId,
        sectorId: input.sectorId,
        categoryId: input.categoryId,
        supplierId: input.supplierId,
        description: input.description,
        purchaseDate: input.purchaseDate,
        totalValue: round2(subtotal - input.discount + input.freight + input.otherCosts),
        discount: input.discount,
        freight: input.freight,
        otherCosts: input.otherCosts,
        paymentMethod: input.paymentMethod,
        status: input.status,
        invoiceNumber: input.invoiceNumber,
        orderNumber: input.orderNumber,
        costCenterId: input.costCenterId,
        etapaNome: input.etapaNome,
        notes: input.notes,
        createdBy: "Carlos Mendes",
        createdAt: input.purchaseDate,
      };
      setItems((prev) => [...prev, ...newItems]);
      setPurchases((prev) => [purchase, ...prev]);
      log(id, "cadastrou a compra.");
      if (!input.invoiceNumber) {
        setPendencies((prev) => [
          {
            id: `pend-new-${id}`,
            type: "Compra sem nota fiscal",
            projectId: input.projectId,
            purchaseId: id,
            description: `${input.description} · ${code}`,
            responsible: "Carlos Mendes",
            date: formatDate(input.purchaseDate),
            status: "Aberta",
            action: "Adicionar nota fiscal",
          },
          ...prev,
        ]);
      }
      return purchase;
    },
    [log, purchases.length],
  );

  const addInvoice = useCallback(
    (input: NewInvoiceInput) => {
      const invoice: Invoice = {
        id: `inv-new-${invoices.length + 1}`,
        projectId: input.projectId,
        sectorId: input.sectorId,
        categoryId: input.categoryId,
        supplierId: input.supplierId,
        invoiceNumber: input.invoiceNumber,
        issueDate: input.issueDate,
        value: input.value,
        fileName: input.fileName,
        status: "Arquivada",
        purchaseId: input.purchaseId,
      };
      setInvoices((prev) => [invoice, ...prev]);
      setDocuments((prev) => [
        {
          id: `${invoice.id}-doc`,
          invoiceId: invoice.id,
          purchaseId: input.purchaseId,
          type: "Nota fiscal",
          name: input.fileName,
          size: "0,9 MB",
          uploadedBy: "Carlos Mendes",
          uploadedAt: formatDate(input.issueDate),
        },
        ...prev,
      ]);
      if (input.purchaseId) {
        const pid = input.purchaseId;
        setPurchases((prev) => prev.map((p) => (p.id === pid ? { ...p, invoiceNumber: input.invoiceNumber } : p)));
        setPendencies((prev) => prev.filter((pd) => !(pd.purchaseId === pid && pd.type === "Compra sem nota fiscal")));
        log(pid, `anexou a nota fiscal ${input.invoiceNumber}.`);
      }
      return invoice;
    },
    [invoices.length, log],
  );

  const markAsPaid = useCallback(
    (purchaseId: string) => {
      setPurchases((prev) => prev.map((p) => (p.id === purchaseId ? { ...p, status: "Pago" } : p)));
      setInvoices((prev) => prev.map((i) => (i.purchaseId === purchaseId ? { ...i, status: "Conferida" } : i)));
      setPendencies((prev) => prev.filter((pd) => !(pd.purchaseId === purchaseId && pd.type === "Pagamento pendente")));
      log(purchaseId, "marcou o pagamento como realizado.", "Juliana Freitas");
    },
    [log],
  );

  const linkStage = useCallback(
    (purchaseId: string, etapaNome: string) => {
      setPurchases((prev) => prev.map((p) => (p.id === purchaseId ? { ...p, etapaNome } : p)));
      log(purchaseId, `vinculou a compra à etapa "${etapaNome}".`);
    },
    [log],
  );

  const duplicatePurchase = useCallback(
    (purchaseId: string) => {
      const source = purchases.find((p) => p.id === purchaseId);
      if (!source) return undefined;
      const seq = 900 + purchases.length;
      const id = `cmp-${seq}`;
      const copy: Purchase = { ...source, id, code: `CMP-${String(seq).padStart(5, "0")}`, status: "Solicitada", createdAt: todayISO, purchaseDate: todayISO };
      delete (copy as { invoiceNumber?: string }).invoiceNumber;
      setItems((prev) => [
        ...prev,
        ...prev.filter((it) => it.purchaseId === purchaseId).map((it, idx) => ({ ...it, id: `${id}-item-${idx + 1}`, purchaseId: id })),
      ]);
      setPurchases((prev) => [copy, ...prev]);
      log(id, `duplicou a compra ${source.code}.`);
      return copy;
    },
    [log, purchases],
  );

  const deletePurchase = useCallback((purchaseId: string) => {
    setPurchases((prev) => prev.filter((p) => p.id !== purchaseId));
    setItems((prev) => prev.filter((i) => i.purchaseId !== purchaseId));
    setPendencies((prev) => prev.filter((pd) => pd.purchaseId !== purchaseId));
  }, []);

  const resolvePendency = useCallback((pendencyId: string) => {
    setPendencies((prev) => prev.map((p) => (p.id === pendencyId ? { ...p, status: "Resolvida" } : p)));
  }, []);

  const value = useMemo<ComprasContextValue>(
    () => ({
      purchases,
      items,
      invoices,
      documents,
      history,
      pendencies,
      addPurchase,
      addInvoice,
      markAsPaid,
      linkStage,
      duplicatePurchase,
      deletePurchase,
      resolvePendency,
      itemsOf: (id) => items.filter((i) => i.purchaseId === id),
      documentsOf: (id) => documents.filter((d) => d.purchaseId === id),
      historyOf: (id) => history.filter((h) => h.purchaseId === id),
      invoiceOf: (id) => invoices.find((i) => i.purchaseId === id),
    }),
    [addInvoice, addPurchase, deletePurchase, documents, duplicatePurchase, history, invoices, items, linkStage, markAsPaid, pendencies, purchases, resolvePendency],
  );

  return <ComprasContext.Provider value={value}>{children}</ComprasContext.Provider>;
}

export function useCompras() {
  const ctx = useContext(ComprasContext);
  if (!ctx) throw new Error("useCompras deve ser usado dentro de ComprasProvider");
  return ctx;
}

export { comprasAlerts, comprasProjects, costCenters, purchaseCategories, sectors, suppliers };
