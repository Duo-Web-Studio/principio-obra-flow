export type PurchaseStatus =
  | "Solicitada"
  | "Aprovada"
  | "Comprada"
  | "Aguardando entrega"
  | "Entregue"
  | "Pago"
  | "Cancelada";

export const purchaseStatuses: PurchaseStatus[] = [
  "Solicitada",
  "Aprovada",
  "Comprada",
  "Aguardando entrega",
  "Entregue",
  "Pago",
  "Cancelada",
];

export type DocumentStatus =
  | "Arquivada"
  | "Pendente"
  | "Vinculada"
  | "Sem comprovante"
  | "Pagamento pendente"
  | "Conferida";

export const documentStatuses: DocumentStatus[] = [
  "Arquivada",
  "Pendente",
  "Vinculada",
  "Sem comprovante",
  "Pagamento pendente",
  "Conferida",
];

export type PaymentMethod =
  | "Pix"
  | "Boleto"
  | "Transferência"
  | "Cartão"
  | "Dinheiro"
  | "Parcelado"
  | "Outros";

export const paymentMethods: PaymentMethod[] = [
  "Pix",
  "Boleto",
  "Transferência",
  "Cartão",
  "Dinheiro",
  "Parcelado",
  "Outros",
];

export type PurchaseDocumentType =
  | "Nota fiscal"
  | "DANFE"
  | "Boleto"
  | "Comprovante de pagamento"
  | "Pedido de compra"
  | "Orçamento"
  | "Recibo"
  | "Contrato"
  | "Comprovante de entrega";

export const purchaseDocumentTypes: PurchaseDocumentType[] = [
  "Nota fiscal",
  "DANFE",
  "Boleto",
  "Comprovante de pagamento",
  "Pedido de compra",
  "Orçamento",
  "Recibo",
  "Contrato",
  "Comprovante de entrega",
];

export interface ComprasProject {
  id: string;
  name: string;
  client: string;
  city: string;
}

export interface Sector {
  id: string;
  name: string;
}

export interface PurchaseCategory {
  id: string;
  name: string;
}

export interface CostCenter {
  id: string;
  code: string;
  name: string;
}

export interface Supplier {
  id: string;
  name: string;
  cnpj: string;
  phone: string;
  email: string;
}

export interface PurchaseItem {
  id: string;
  purchaseId: string;
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  totalPrice: number;
}

export interface PurchaseDocument {
  id: string;
  purchaseId?: string | undefined;
  invoiceId?: string | undefined;
  type: PurchaseDocumentType;
  name: string;
  /** Caminho no bucket privado compras-docs (abrir com URL assinada). */
  filePath?: string | undefined;
  size: string;
  uploadedBy: string;
  uploadedAt: string;
}

export interface Invoice {
  id: string;
  purchaseId?: string | undefined;
  projectId: string;
  sectorId: string;
  categoryId: string;
  supplierId: string;
  invoiceNumber: string;
  issueDate: string;
  value: number;
  /** Caminho no bucket privado compras-docs (abrir com URL assinada). */
  filePath?: string | undefined;
  fileName: string;
  status: DocumentStatus;
}

export interface PurchaseHistoryEntry {
  id: string;
  purchaseId: string;
  at: string;
  user: string;
  description: string;
}

export interface Purchase {
  id: string;
  code: string;
  projectId: string;
  sectorId: string;
  categoryId: string;
  supplierId: string;
  description: string;
  purchaseDate: string;
  totalValue: number;
  discount: number;
  freight: number;
  otherCosts: number;
  paymentMethod: PaymentMethod;
  status: PurchaseStatus;
  invoiceNumber?: string | undefined;
  orderNumber?: string | undefined;
  costCenterId?: string | undefined;
  /** Etapa do cronograma relacionada (opcional). */
  etapaId?: string | undefined;
  etapaNome?: string | undefined;
  notes?: string | undefined;
  createdBy: string;
  createdAt: string;
}

export type PendencyType =
  | "Compra sem nota fiscal"
  | "Compra sem comprovante"
  | "Nota sem obra vinculada"
  | "Nota sem setor"
  | "Pagamento pendente"
  | "Documento sem fornecedor";

export interface Pendency {
  id: string;
  type: PendencyType;
  projectId?: string | undefined;
  purchaseId?: string | undefined;
  invoiceId?: string | undefined;
  description: string;
  responsible: string;
  date: string;
  status: "Aberta" | "Em análise" | "Resolvida";
  action: string;
}

export interface ComprasAlert {
  id: string;
  title: string;
  detail: string;
  tone: "warning" | "info" | "danger";
}
