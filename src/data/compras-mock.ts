import type {
  ComprasAlert,
  ComprasProject,
  CostCenter,
  DocumentStatus,
  Invoice,
  PaymentMethod,
  Pendency,
  Purchase,
  PurchaseCategory,
  PurchaseDocument,
  PurchaseDocumentType,
  PurchaseItem,
  PurchaseHistoryEntry,
  PurchaseStatus,
  Sector,
  Supplier,
} from "@/types/compras";

/* ---------------------------------- base --------------------------------- */

export const comprasProjects: ComprasProject[] = [
  { id: "jardim-das-palmeiras", name: "Residencial Jardim das Palmeiras", client: "Palmeiras Incorporações", city: "Rio Verde - GO" },
  { id: "edificio-central", name: "Edifício Central", client: "Central Empreendimentos", city: "Goiânia - GO" },
  { id: "casa-alto-da-serra", name: "Casa Alto da Serra", client: "Família Nogueira", city: "Caldas Novas - GO" },
  { id: "reforma-comercial-centro", name: "Reforma Comercial Centro", client: "Grupo Vértice", city: "Rio Verde - GO" },
];

export const sectors: Sector[] = [
  { id: "estrutura", name: "Estrutura" },
  { id: "fundacao", name: "Fundação" },
  { id: "alvenaria", name: "Alvenaria" },
  { id: "eletrica", name: "Elétrica" },
  { id: "hidraulica", name: "Hidráulica" },
  { id: "cobertura", name: "Cobertura" },
  { id: "pintura", name: "Pintura" },
  { id: "acabamento", name: "Acabamento" },
  { id: "administrativo", name: "Administrativo" },
  { id: "ferramentas", name: "Ferramentas e equipamentos" },
  { id: "seguranca", name: "Segurança" },
  { id: "transporte", name: "Transporte" },
  { id: "outros-setor", name: "Outros" },
];

export const purchaseCategories: PurchaseCategory[] = [
  { id: "materiais", name: "Materiais" },
  { id: "servicos", name: "Serviços" },
  { id: "equipamentos", name: "Equipamentos" },
  { id: "ferramentas", name: "Ferramentas" },
  { id: "epi", name: "EPI" },
  { id: "locacao", name: "Locação" },
  { id: "frete", name: "Frete" },
  { id: "combustivel", name: "Combustível" },
  { id: "alimentacao", name: "Alimentação" },
  { id: "manutencao", name: "Manutenção" },
  { id: "outros-categoria", name: "Outros" },
];

export const costCenters: CostCenter[] = [
  { id: "cc-001", code: "CC-001", name: "Fundação" },
  { id: "cc-002", code: "CC-002", name: "Estrutura" },
  { id: "cc-003", code: "CC-003", name: "Alvenaria" },
  { id: "cc-004", code: "CC-004", name: "Instalações" },
  { id: "cc-005", code: "CC-005", name: "Acabamentos" },
  { id: "cc-006", code: "CC-006", name: "Administrativo" },
];

export const suppliers: Supplier[] = [
  { id: "casa-do-construtor", name: "Casa do Construtor", cnpj: "12.345.678/0001-00", phone: "(64) 3621-4410", email: "vendas@casadoconstrutor.com.br" },
  { id: "construmais", name: "Construmais Materiais", cnpj: "08.114.552/0001-71", phone: "(64) 3622-8890", email: "comercial@construmais.com.br" },
  { id: "aco-forte", name: "Aço Forte Distribuidora", cnpj: "19.224.007/0001-32", phone: "(62) 3241-7700", email: "pedidos@acoforte.com.br" },
  { id: "concreteira-goias", name: "Concreteira Goiás", cnpj: "23.907.441/0001-05", phone: "(62) 3092-1180", email: "usina@concreteiragoias.com.br" },
  { id: "eletro-sul", name: "EletroSul Instalações", cnpj: "31.448.220/0001-64", phone: "(64) 3623-1122", email: "atendimento@eletrosul.com.br" },
  { id: "hidro-center", name: "Hidro Center", cnpj: "05.771.309/0001-18", phone: "(64) 3624-5500", email: "hidro@hidrocenter.com.br" },
  { id: "tintas-primor", name: "Tintas Primor", cnpj: "44.012.885/0001-90", phone: "(62) 3255-6633", email: "loja@tintasprimor.com.br" },
  { id: "loca-maquinas", name: "LocaMáquinas Equipamentos", cnpj: "27.630.114/0001-47", phone: "(62) 3281-9040", email: "locacao@locamaquinas.com.br" },
  { id: "epi-protege", name: "Protege EPI", cnpj: "16.882.475/0001-23", phone: "(64) 3625-7788", email: "vendas@protegeepi.com.br" },
  { id: "transporte-rv", name: "Transportes Rio Verde", cnpj: "09.553.810/0001-56", phone: "(64) 3626-3030", email: "logistica@transportesrv.com.br" },
  { id: "madeireira-planalto", name: "Madeireira Planalto", cnpj: "21.345.900/0001-11", phone: "(62) 3212-4455", email: "contato@madeiraplanalto.com.br" },
  { id: "ceramica-vitoria", name: "Cerâmica Vitória", cnpj: "37.998.226/0001-08", phone: "(64) 3627-9911", email: "comercial@ceramicavitoria.com.br" },
];

export const comprasUsers = ["Carlos Mendes", "Juliana Freitas", "Marcos Tavares", "Ana Paula Lima"];

/* ------------------------------ deterministic ----------------------------- */

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const rand = rng(20260912);
const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)]!;
const between = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

export const formatDate = (value: string) => {
  const [y, m, d] = value.split("-");
  return `${d}/${m}/${y}`;
};

interface Blueprint {
  sector: string;
  category: string;
  supplier: string;
  description: string;
  etapa?: string;
  costCenter?: string;
  items: { description: string; quantity: number; unit: string; unitPrice: number; plannedQuantity?: number }[];
}

const blueprints: Blueprint[] = [
  {
    sector: "alvenaria", category: "materiais", supplier: "ceramica-vitoria",
    description: "Blocos cerâmicos para alvenaria do pavimento térreo",
    etapa: "Execução de alvenaria", costCenter: "cc-003",
    items: [
      { description: "Bloco cerâmico 14x19x29", quantity: 2000, unit: "un", unitPrice: 2.1, plannedQuantity: 8430 },
      { description: "Argamassa de assentamento", quantity: 80, unit: "sacos", unitPrice: 31.5 },
    ],
  },
  {
    sector: "estrutura", category: "materiais", supplier: "concreteira-goias",
    description: "Concreto usinado FCK 30 para laje do pavimento térreo",
    etapa: "Concretagem da laje do pavimento térreo", costCenter: "cc-002",
    items: [
      { description: "Concreto usinado FCK 30 MPa", quantity: 48, unit: "m³", unitPrice: 428 },
      { description: "Bomba lança (serviço)", quantity: 1, unit: "diária", unitPrice: 1850 },
    ],
  },
  {
    sector: "estrutura", category: "materiais", supplier: "aco-forte",
    description: "Aço CA-50 para armação de pilares e vigas",
    etapa: "Armação de pilares", costCenter: "cc-002",
    items: [
      { description: "Aço CA-50 10 mm", quantity: 3200, unit: "kg", unitPrice: 7.4 },
      { description: "Aço CA-60 5 mm", quantity: 850, unit: "kg", unitPrice: 8.1 },
      { description: "Arame recozido", quantity: 60, unit: "kg", unitPrice: 19.9 },
    ],
  },
  {
    sector: "fundacao", category: "servicos", supplier: "construmais",
    description: "Execução de estacas escavadas da fundação",
    etapa: "Fundação profunda", costCenter: "cc-001",
    items: [{ description: "Estaca escavada Ø30 cm", quantity: 340, unit: "m", unitPrice: 96.5 }],
  },
  {
    sector: "fundacao", category: "materiais", supplier: "construmais",
    description: "Cimento e brita para blocos de fundação",
    costCenter: "cc-001",
    items: [
      { description: "Cimento CP II-Z 50 kg", quantity: 260, unit: "sacos", unitPrice: 42.9 },
      { description: "Brita nº 1", quantity: 34, unit: "m³", unitPrice: 118 },
      { description: "Areia média lavada", quantity: 28, unit: "m³", unitPrice: 96 },
    ],
  },
  {
    sector: "eletrica", category: "materiais", supplier: "eletro-sul",
    description: "Cabos e eletrodutos para instalações elétricas",
    etapa: "Instalações elétricas", costCenter: "cc-004",
    items: [
      { description: "Cabo flexível 2,5 mm²", quantity: 1800, unit: "m", unitPrice: 3.45 },
      { description: "Eletroduto corrugado 25 mm", quantity: 640, unit: "m", unitPrice: 2.6 },
      { description: "Caixa de passagem 4x2", quantity: 220, unit: "un", unitPrice: 4.2 },
    ],
  },
  {
    sector: "hidraulica", category: "materiais", supplier: "hidro-center",
    description: "Tubos e conexões de água fria",
    etapa: "Instalações hidráulicas", costCenter: "cc-004",
    items: [
      { description: "Tubo PVC soldável 25 mm", quantity: 268, unit: "m", unitPrice: 12.4, plannedQuantity: 268 },
      { description: "Conexões hidráulicas (kit)", quantity: 180, unit: "un", unitPrice: 6.9, plannedQuantity: 342 },
    ],
  },
  {
    sector: "cobertura", category: "materiais", supplier: "madeireira-planalto",
    description: "Madeiramento e telhas para a cobertura",
    etapa: "Montagem da cobertura", costCenter: "cc-005",
    items: [
      { description: "Terça de eucalipto 6x12 cm", quantity: 120, unit: "un", unitPrice: 78 },
      { description: "Telha cerâmica portuguesa", quantity: 4200, unit: "un", unitPrice: 3.35 },
    ],
  },
  {
    sector: "pintura", category: "materiais", supplier: "tintas-primor",
    description: "Tinta acrílica e massa corrida para pintura interna",
    etapa: "Pintura interna", costCenter: "cc-005",
    items: [
      { description: "Tinta acrílica premium 18 L", quantity: 32, unit: "lata", unitPrice: 389 },
      { description: "Massa corrida PVA 25 kg", quantity: 48, unit: "saco", unitPrice: 62 },
    ],
  },
  {
    sector: "acabamento", category: "materiais", supplier: "ceramica-vitoria",
    description: "Porcelanato e rejunte para áreas internas",
    costCenter: "cc-005",
    items: [
      { description: "Porcelanato acetinado 80x80", quantity: 420, unit: "m²", unitPrice: 89.9 },
      { description: "Rejunte flexível 5 kg", quantity: 40, unit: "un", unitPrice: 34.5 },
    ],
  },
  {
    sector: "ferramentas", category: "locacao", supplier: "loca-maquinas",
    description: "Locação de betoneira e andaimes para o mês",
    items: [
      { description: "Betoneira 400 L (mensal)", quantity: 2, unit: "un", unitPrice: 780 },
      { description: "Andaime fachadeiro (módulo)", quantity: 24, unit: "un", unitPrice: 62 },
    ],
  },
  {
    sector: "seguranca", category: "epi", supplier: "epi-protege",
    description: "Reposição de EPIs para a equipe de campo",
    items: [
      { description: "Capacete classe B", quantity: 40, unit: "un", unitPrice: 32.9 },
      { description: "Luva de vaqueta", quantity: 120, unit: "par", unitPrice: 18.5 },
      { description: "Cinto paraquedista", quantity: 12, unit: "un", unitPrice: 189 },
    ],
  },
  {
    sector: "transporte", category: "frete", supplier: "transporte-rv",
    description: "Frete de materiais até o canteiro",
    items: [{ description: "Frete caminhão truck", quantity: 4, unit: "viagem", unitPrice: 890 }],
  },
  {
    sector: "administrativo", category: "alimentacao", supplier: "casa-do-construtor",
    description: "Insumos e alimentação da equipe administrativa",
    costCenter: "cc-006",
    items: [
      { description: "Cesta de alimentação", quantity: 18, unit: "un", unitPrice: 210 },
      { description: "Material de escritório", quantity: 1, unit: "kit", unitPrice: 640 },
    ],
  },
  {
    sector: "outros-setor", category: "combustivel", supplier: "casa-do-construtor",
    description: "Abastecimento de máquinas e veículos da obra",
    items: [{ description: "Óleo diesel S10", quantity: 620, unit: "L", unitPrice: 6.19 }],
  },
  {
    sector: "ferramentas", category: "manutencao", supplier: "loca-maquinas",
    description: "Manutenção preventiva de equipamentos",
    items: [{ description: "Manutenção de betoneira e vibrador", quantity: 3, unit: "serviço", unitPrice: 480 }],
  },
];

const statusPool: PurchaseStatus[] = [
  "Pago", "Pago", "Entregue", "Comprada", "Aguardando entrega", "Aprovada", "Solicitada", "Pago", "Entregue", "Cancelada",
];

const paymentPool: PaymentMethod[] = ["Pix", "Boleto", "Transferência", "Cartão", "Parcelado", "Dinheiro"];

const round2 = (v: number) => Math.round(v * 100) / 100;

/* ------------------------------- generation ------------------------------- */

const purchases: Purchase[] = [];
const purchaseItems: PurchaseItem[] = [];
const invoices: Invoice[] = [];
const documents: PurchaseDocument[] = [];
const history: PurchaseHistoryEntry[] = [];

let invoiceSeq = 38210;

for (let i = 0; i < 50; i++) {
  const bp = blueprints[i % blueprints.length]!;
  const project = comprasProjects[i % 4 === 0 ? 0 : between(0, 3)]!;
  const id = `cmp-${String(380 + i).padStart(5, "0")}`;
  const code = `CMP-${String(380 + i).padStart(5, "0")}`;
  const month = between(8, 12);
  const day = between(1, 28);
  const date = iso(2026, month, day);
  const status = statusPool[i % statusPool.length]!;
  const factor = 0.75 + rand() * 0.7;

  const items: PurchaseItem[] = bp.items.map((it, idx) => {
    const quantity = Math.max(1, Math.round(it.quantity * factor));
    const unitPrice = round2(it.unitPrice * (0.95 + rand() * 0.12));
    return {
      id: `${id}-item-${idx + 1}`,
      purchaseId: id,
      description: it.description,
      quantity,
      unit: it.unit,
      unitPrice,
      totalPrice: round2(quantity * unitPrice),
      plannedQuantity: it.plannedQuantity,
    };
  });
  purchaseItems.push(...items);

  const subtotal = round2(items.reduce((s, it) => s + it.totalPrice, 0));
  const discount = i % 5 === 0 ? round2(subtotal * 0.03) : 0;
  const freight = i % 3 === 0 ? between(120, 780) : 0;
  const otherCosts = i % 7 === 0 ? between(60, 320) : 0;
  const totalValue = round2(subtotal - discount + freight + otherCosts);

  const hasInvoice = status !== "Solicitada" && status !== "Cancelada" && i % 9 !== 4;
  const invoiceNumber = hasInvoice ? `NF ${String(invoiceSeq++)}` : undefined;

  purchases.push({
    id,
    code,
    projectId: project.id,
    sectorId: bp.sector,
    categoryId: bp.category,
    supplierId: bp.supplier,
    description: bp.description,
    purchaseDate: date,
    totalValue,
    discount,
    freight,
    otherCosts,
    paymentMethod: paymentPool[i % paymentPool.length]!,
    status,
    invoiceNumber,
    orderNumber: i % 4 === 0 ? `PED-${2200 + i}` : undefined,
    costCenterId: bp.costCenter,
    etapaId: bp.etapa ? `etapa-${bp.sector}` : undefined,
    etapaNome: bp.etapa,
    notes: i % 6 === 0 ? "Entrega programada com o almoxarifado da obra." : undefined,
    createdBy: comprasUsers[i % comprasUsers.length]!,
    createdAt: date,
  });

  history.push(
    { id: `${id}-h1`, purchaseId: id, at: `${formatDate(date)} 14:32`, user: comprasUsers[i % comprasUsers.length]!, description: "cadastrou a compra." },
    ...(hasInvoice
      ? [{ id: `${id}-h2`, purchaseId: id, at: `${formatDate(date)} 14:40`, user: comprasUsers[(i + 1) % comprasUsers.length]!, description: `anexou a nota fiscal ${invoiceNumber}.` }]
      : []),
    ...(status === "Pago"
      ? [{ id: `${id}-h3`, purchaseId: id, at: `${formatDate(date)} 09:12`, user: "Juliana Freitas", description: "marcou o pagamento como realizado." }]
      : []),
    ...(bp.etapa
      ? [{ id: `${id}-h4`, purchaseId: id, at: `${formatDate(date)} 10:43`, user: "Carlos Mendes", description: `vinculou a compra à etapa "${bp.etapa}".` }]
      : []),
  );

  if (hasInvoice) {
    const invStatus: DocumentStatus =
      status === "Pago" ? "Conferida" : status === "Aguardando entrega" ? "Pagamento pendente" : i % 8 === 3 ? "Sem comprovante" : "Vinculada";
    invoices.push({
      id: `inv-${id}`,
      purchaseId: id,
      projectId: project.id,
      sectorId: bp.sector,
      categoryId: bp.category,
      supplierId: bp.supplier,
      invoiceNumber: invoiceNumber!,
      issueDate: date,
      value: totalValue,
      fileName: `${invoiceNumber!.replace(" ", "_")}.pdf`,
      fileUrl: "/projetos-demo/Hidraulico_R01.pdf",
      status: invStatus,
    });

    const docTypes: PurchaseDocumentType[] = status === "Pago" ? ["Nota fiscal", "DANFE", "Comprovante de pagamento"] : ["Nota fiscal", "Pedido de compra"];
    docTypes.forEach((t, idx) => {
      documents.push({
        id: `${id}-doc-${idx + 1}`,
        purchaseId: id,
        invoiceId: `inv-${id}`,
        type: t,
        name: `${t.replace(/ /g, "_")}_${code}.pdf`,
        fileUrl: "/projetos-demo/Hidraulico_R01.pdf",
        size: `${(0.4 + rand() * 2.2).toFixed(1).replace(".", ",")} MB`,
        uploadedBy: comprasUsers[(i + idx) % comprasUsers.length]!,
        uploadedAt: formatDate(date),
      });
    });
  }
}

// Notas avulsas (arquivadas sem compra vinculada) até completar 40 notas.
let avulsa = 0;
while (invoices.length < 40) {
  const bp = blueprints[avulsa % blueprints.length]!;
  const project = comprasProjects[avulsa % comprasProjects.length]!;
  const id = `inv-avulsa-${avulsa + 1}`;
  const date = iso(2026, between(9, 12), between(1, 28));
  const value = between(1800, 24000);
  invoices.push({
    id,
    projectId: project.id,
    sectorId: bp.sector,
    categoryId: bp.category,
    supplierId: bp.supplier,
    invoiceNumber: `NF ${invoiceSeq++}`,
    issueDate: date,
    value,
    fileName: `NF_avulsa_${avulsa + 1}.pdf`,
    fileUrl: "/projetos-demo/Hidraulico_R01.pdf",
    status: avulsa % 3 === 0 ? "Pendente" : "Arquivada",
  });
  documents.push({
    id: `${id}-doc`,
    invoiceId: id,
    type: "Nota fiscal",
    name: `NF_avulsa_${avulsa + 1}.pdf`,
    fileUrl: "/projetos-demo/Hidraulico_R01.pdf",
    size: "0,8 MB",
    uploadedBy: comprasUsers[avulsa % comprasUsers.length]!,
    uploadedAt: formatDate(date),
  });
  avulsa++;
}

export const seedPurchases = purchases;
export const seedPurchaseItems = purchaseItems;
export const seedInvoices = invoices;
export const seedDocuments = documents;
export const seedHistory = history;

export const seedPendencies: Pendency[] = purchases
  .filter((p) => !p.invoiceNumber && p.status !== "Cancelada")
  .slice(0, 6)
  .map((p, i) => ({
    id: `pend-nf-${i + 1}`,
    type: "Compra sem nota fiscal" as const,
    projectId: p.projectId,
    purchaseId: p.id,
    description: `${p.description} · ${p.code}`,
    responsible: comprasUsers[i % comprasUsers.length]!,
    date: formatDate(p.purchaseDate),
    status: "Aberta" as const,
    action: "Adicionar nota fiscal",
  }))
  .concat(
    invoices
      .filter((inv) => inv.status === "Sem comprovante")
      .slice(0, 3)
      .map((inv, i) => ({
        id: `pend-comp-${i + 1}`,
        type: "Compra sem comprovante" as const,
        projectId: inv.projectId,
        invoiceId: inv.id,
        description: `${inv.invoiceNumber} sem comprovante de pagamento anexado`,
        responsible: "Juliana Freitas",
        date: formatDate(inv.issueDate),
        status: "Em análise" as const,
        action: "Anexar comprovante",
      })),
    invoices
      .filter((inv) => inv.status === "Pagamento pendente")
      .slice(0, 3)
      .map((inv, i) => ({
        id: `pend-pag-${i + 1}`,
        type: "Pagamento pendente" as const,
        projectId: inv.projectId,
        invoiceId: inv.id,
        description: `${inv.invoiceNumber} aguardando confirmação de pagamento`,
        responsible: "Marcos Tavares",
        date: formatDate(inv.issueDate),
        status: "Aberta" as const,
        action: "Confirmar pagamento",
      })),
  );

export const comprasAlerts: ComprasAlert[] = [
  { id: "al-1", title: "Compra sem nota fiscal há 5 dias", detail: "CMP-00428 · Construmais Materiais · Residencial Jardim das Palmeiras", tone: "danger" },
  { id: "al-2", title: "Nota fiscal cadastrada sem comprovante de pagamento", detail: "NF 038294 · Casa do Construtor", tone: "warning" },
  { id: "al-3", title: "Compra aguardando entrega", detail: "Concreto usinado FCK 30 · entrega prevista para amanhã", tone: "info" },
  { id: "al-4", title: "Nova compra adicionada à obra Residencial Jardim das Palmeiras", detail: "Blocos cerâmicos · R$ 6.720,00", tone: "info" },
];

/* -------------------------------- helpers -------------------------------- */

export const sectorName = (id: string) => sectors.find((s) => s.id === id)?.name ?? id;
export const categoryName = (id: string) => purchaseCategories.find((c) => c.id === id)?.name ?? id;
export const supplierName = (id: string) => suppliers.find((s) => s.id === id)?.name ?? id;
export const projectName = (id: string) => comprasProjects.find((p) => p.id === id)?.name ?? id;
export const costCenterLabel = (id?: string) => {
  const cc = costCenters.find((c) => c.id === id);
  return cc ? `${cc.code} · ${cc.name}` : "—";
};
