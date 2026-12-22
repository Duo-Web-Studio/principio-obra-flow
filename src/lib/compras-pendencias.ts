// Pendências do arquivo de compras, derivadas dos dados (nunca gravadas).
import { formatDate } from "@/lib/compras-config";
import type { Invoice, Pendency, Purchase, PurchaseDocument } from "@/types/compras";

/** Pendências derivadas: compra sem nota, paga sem comprovante, entregue aguardando pagamento. */
export function derivarPendencias(d: { purchases: Purchase[]; invoices: Invoice[]; documents: PurchaseDocument[] }): Pendency[] {
  const out: Pendency[] = [];
  for (const p of d.purchases) {
    if (p.status === "Cancelada") continue;
    const nota = d.invoices.find((i) => i.purchaseId === p.id);
    const base = { projectId: p.projectId, purchaseId: p.id, responsible: p.createdBy, date: formatDate(p.purchaseDate), status: "Aberta" as const };
    if (!nota && !p.invoiceNumber) {
      out.push({ ...base, id: `nf-${p.id}`, type: "Compra sem nota fiscal", description: `${p.description} · ${p.code}`, action: "Adicionar nota fiscal" });
    }
    if (p.status === "Pago" && !d.documents.some((doc) => doc.purchaseId === p.id && doc.type === "Comprovante de pagamento")) {
      out.push({ ...base, id: `comp-${p.id}`, type: "Compra sem comprovante", description: `${p.description} · ${p.code} sem comprovante de pagamento`, action: "Anexar comprovante" });
    }
    if (p.status !== "Pago" && (p.status === "Entregue" || nota?.status === "Pagamento pendente")) {
      out.push({ ...base, id: `pag-${p.id}`, type: "Pagamento pendente", description: `${p.description} · ${p.code} aguardando pagamento`, action: "Confirmar pagamento" });
    }
  }
  return out;
}
