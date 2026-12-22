import { describe, expect, it } from "vitest";
import { derivarPendencias } from "./compras-pendencias";
import type { Invoice, Purchase, PurchaseDocument } from "@/types/compras";

const compra = (over: Partial<Purchase>): Purchase => ({
  id: "c1",
  code: "CMP-00001",
  projectId: "o1",
  sectorId: "estrutura",
  categoryId: "materiais",
  supplierId: "f1",
  description: "Aço",
  purchaseDate: "2026-12-01",
  totalValue: 100,
  discount: 0,
  freight: 0,
  otherCosts: 0,
  paymentMethod: "Pix",
  status: "Comprada",
  createdBy: "Ana",
  createdAt: "2026-12-01T10:00:00Z",
  ...over,
});
const nota = (over: Partial<Invoice>): Invoice => ({
  id: "n1", purchaseId: "c1", projectId: "o1", sectorId: "estrutura", categoryId: "materiais", supplierId: "f1",
  invoiceNumber: "NF 1", issueDate: "2026-12-01", value: 100, fileName: "nf.pdf", status: "Vinculada", ...over,
});
const tipos = (purchases: Purchase[], invoices: Invoice[] = [], documents: PurchaseDocument[] = []) =>
  derivarPendencias({ purchases, invoices, documents }).map((p) => p.type);

describe("derivarPendencias", () => {
  it("compra sem nota fiscal gera pendência; com nota vinculada ou número, não", () => {
    expect(tipos([compra({})])).toEqual(["Compra sem nota fiscal"]);
    expect(tipos([compra({})], [nota({})])).toEqual([]);
    expect(tipos([compra({ invoiceNumber: "NF 9" })])).toEqual([]);
  });

  it("compra cancelada não gera pendência", () => {
    expect(tipos([compra({ status: "Cancelada" })])).toEqual([]);
  });

  it("entregue e não paga: pagamento pendente", () => {
    expect(tipos([compra({ status: "Entregue" })], [nota({})])).toEqual(["Pagamento pendente"]);
  });

  it("paga sem comprovante de pagamento; com comprovante anexado, sem pendência", () => {
    expect(tipos([compra({ status: "Pago" })], [nota({})])).toEqual(["Compra sem comprovante"]);
    const comp: PurchaseDocument = { id: "d1", purchaseId: "c1", type: "Comprovante de pagamento", name: "pix.pdf", size: "1 KB", uploadedBy: "Ana", uploadedAt: "01/12/2026" };
    expect(tipos([compra({ status: "Pago" })], [nota({})], [comp])).toEqual([]);
  });

  it("nota com status 'Pagamento pendente' marca a compra", () => {
    expect(tipos([compra({})], [nota({ status: "Pagamento pendente" })])).toEqual(["Pagamento pendente"]);
  });
});
