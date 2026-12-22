// Compras e notas fiscais no banco (db/banco-novo/0003_compras.sql), sob RLS: só a equipe ativa lê e grava.
// Mantém a mesma interface que as telas usavam com os dados de demonstração. Total da compra e pendências
// são derivados dos dados, nunca gravados.
import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { obrasQuery, todayISO, type ObraView } from "@/lib/obras-api";
import { formatDate, formatDateTime, formatSize } from "@/lib/compras-config";
import { derivarPendencias } from "@/lib/compras-pendencias";
import { useSession } from "@/routes/_authenticated/route";
import type {
  ComprasAlert,
  ComprasProject,
  DocumentStatus,
  Invoice,
  Pendency,
  Purchase,
  PurchaseDocument,
  PurchaseDocumentType,
  PurchaseHistoryEntry,
  PurchaseItem,
  PurchaseStatus,
  Supplier,
} from "@/types/compras";

export const BUCKET_COMPRAS = "compras-docs";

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
  etapaId?: string;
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
  file?: File | null;
  purchaseId?: string;
}

export interface NewSupplierInput {
  name: string;
  cnpj: string;
  phone: string;
  email: string;
}

interface Dados {
  suppliers: Supplier[];
  purchases: Purchase[];
  items: PurchaseItem[];
  invoices: Invoice[];
  documents: PurchaseDocument[];
  history: PurchaseHistoryEntry[];
}

interface ComprasContextValue extends Dados {
  isLoading: boolean;
  projects: ComprasProject[];
  obras: ObraView[];
  pendencies: Pendency[];
  alerts: ComprasAlert[];
  supplierName: (id: string) => string;
  projectName: (id: string) => string;
  etapaNome: (id?: string) => string | undefined;
  addSupplier: (input: NewSupplierInput) => Promise<Supplier>;
  addPurchase: (input: NewPurchaseInput) => Promise<Purchase>;
  addInvoice: (input: NewInvoiceInput) => Promise<Invoice>;
  addDocument: (purchaseId: string, type: PurchaseDocumentType, file: File) => Promise<void>;
  openFile: (path: string, download?: string) => Promise<void>;
  markAsPaid: (purchaseId: string) => Promise<void>;
  setStatus: (purchaseId: string, status: PurchaseStatus) => Promise<void>;
  linkStage: (purchaseId: string, etapaId: string | null) => Promise<void>;
  duplicatePurchase: (purchaseId: string) => Promise<Purchase | undefined>;
  deletePurchase: (purchaseId: string) => Promise<void>;
  itemsOf: (purchaseId: string) => PurchaseItem[];
  documentsOf: (purchaseId: string) => PurchaseDocument[];
  historyOf: (purchaseId: string) => PurchaseHistoryEntry[];
  invoiceOf: (purchaseId: string) => Invoice | undefined;
}

const ComprasContext = createContext<ComprasContextValue | null>(null);

const round2 = (v: number) => Math.round(v * 100) / 100;

const check = <T,>(res: { error: { message: string } | null; data?: T | null }) => {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
};

const mapPurchase = (c: Tables<"compras">, itens: PurchaseItem[]): Purchase => {
  const subtotal = itens.reduce((s, i) => s + i.totalPrice, 0);
  return {
    id: c.id,
    code: c.codigo,
    projectId: c.obra_id,
    sectorId: c.setor,
    categoryId: c.categoria,
    supplierId: c.fornecedor_id,
    description: c.descricao,
    purchaseDate: c.data_compra,
    totalValue: round2(subtotal - Number(c.desconto) + Number(c.frete) + Number(c.outros_custos)),
    discount: Number(c.desconto),
    freight: Number(c.frete),
    otherCosts: Number(c.outros_custos),
    paymentMethod: c.forma_pagamento as Purchase["paymentMethod"],
    status: c.status as PurchaseStatus,
    invoiceNumber: c.numero_nota ?? undefined,
    orderNumber: c.numero_pedido ?? undefined,
    costCenterId: c.centro_custo ?? undefined,
    etapaId: c.etapa_id ?? undefined,
    notes: c.observacoes || undefined,
    createdBy: c.created_by_nome || "—",
    createdAt: c.created_at,
  };
};

async function fetchCompras(): Promise<Dados> {
  const [f, c, it, nf, docs, hist] = await Promise.all([
    supabase.from("fornecedores").select("*").order("nome"),
    supabase.from("compras").select("*").order("data_compra", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("compra_itens").select("*").order("ordem"),
    supabase.from("notas_fiscais").select("*").order("data_emissao", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("compra_documentos").select("*").order("created_at", { ascending: false }),
    supabase.from("compra_historico").select("*").order("created_at", { ascending: false }),
  ]);
  const items: PurchaseItem[] = check<Tables<"compra_itens">[]>(it).map((i) => ({
    id: i.id,
    purchaseId: i.compra_id,
    description: i.descricao,
    quantity: Number(i.quantidade),
    unit: i.unidade,
    unitPrice: Number(i.preco_unitario),
    totalPrice: round2(Number(i.quantidade) * Number(i.preco_unitario)),
  }));
  return {
    suppliers: check<Tables<"fornecedores">[]>(f).map((s) => ({ id: s.id, name: s.nome, cnpj: s.cnpj, phone: s.telefone, email: s.email })),
    items,
    purchases: check<Tables<"compras">[]>(c).map((row) => mapPurchase(row, items.filter((i) => i.purchaseId === row.id))),
    invoices: check<Tables<"notas_fiscais">[]>(nf).map((n) => ({
      id: n.id,
      purchaseId: n.compra_id ?? undefined,
      projectId: n.obra_id,
      sectorId: n.setor,
      categoryId: n.categoria,
      supplierId: n.fornecedor_id,
      invoiceNumber: n.numero,
      issueDate: n.data_emissao,
      value: Number(n.valor),
      filePath: n.arquivo_path ?? undefined,
      fileName: n.arquivo_nome || "—",
      status: n.status as DocumentStatus,
    })),
    documents: check<Tables<"compra_documentos">[]>(docs).map((d) => ({
      id: d.id,
      purchaseId: d.compra_id ?? undefined,
      invoiceId: d.nota_id ?? undefined,
      type: d.tipo as PurchaseDocumentType,
      name: d.nome,
      filePath: d.arquivo_path,
      size: formatSize(Number(d.tamanho)),
      uploadedBy: d.enviado_por_nome || "—",
      uploadedAt: formatDate(d.created_at),
    })),
    history: check<Tables<"compra_historico">[]>(hist).map((h) => ({
      id: h.id,
      purchaseId: h.compra_id,
      at: formatDateTime(h.created_at),
      user: h.usuario_nome || "—",
      description: h.descricao,
    })),
  };
}

export const comprasQueryKey = ["compras"] as const;
const vazio: Dados = { suppliers: [], purchases: [], items: [], invoices: [], documents: [], history: [] };

function derivarAlertas(d: Dados, pendencias: Pendency[], projectName: (id: string) => string, supplierName: (id: string) => string): ComprasAlert[] {
  const hoje = Date.parse(todayISO());
  const alerts: ComprasAlert[] = [];
  const semNota = pendencias
    .filter((p) => p.type === "Compra sem nota fiscal")
    .map((p) => ({ p, compra: d.purchases.find((c) => c.id === p.purchaseId)! }))
    .sort((a, b) => a.compra.purchaseDate.localeCompare(b.compra.purchaseDate))[0];
  if (semNota) {
    const dias = Math.max(0, Math.round((hoje - Date.parse(semNota.compra.purchaseDate)) / 86_400_000));
    alerts.push({ id: "al-nf", title: `Compra sem nota fiscal há ${dias} dia(s)`, detail: `${semNota.compra.code} · ${supplierName(semNota.compra.supplierId)} · ${projectName(semNota.compra.projectId)}`, tone: "danger" });
  }
  const semComp = pendencias.find((p) => p.type === "Compra sem comprovante");
  if (semComp) alerts.push({ id: "al-comp", title: "Compra paga sem comprovante de pagamento", detail: semComp.description, tone: "warning" });
  const aguardando = d.purchases.filter((p) => p.status === "Aguardando entrega");
  if (aguardando.length) alerts.push({ id: "al-ent", title: `${aguardando.length} compra(s) aguardando entrega`, detail: aguardando.slice(0, 2).map((p) => p.description).join(" · "), tone: "info" });
  const ultima = d.purchases[0];
  if (ultima) alerts.push({ id: "al-nova", title: `Última compra: ${projectName(ultima.projectId)}`, detail: `${ultima.description} · ${ultima.code}`, tone: "info" });
  return alerts;
}

export function ComprasProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const session = useSession();
  const quem = session.nome || session.email;
  const { data = vazio, isLoading } = useQuery({ queryKey: comprasQueryKey, queryFn: fetchCompras, staleTime: 30_000, enabled: !!session.role && session.ativo });
  const { data: obras = [] } = useQuery({ ...obrasQuery, enabled: !!session.role && session.ativo });

  const projects = useMemo<ComprasProject[]>(() => obras.map((o) => ({ id: o.id, name: o.nome, client: o.tipo || o.responsavel || "—", city: o.local || "—" })), [obras]);
  const supplierName = useCallback((id: string) => data.suppliers.find((s) => s.id === id)?.name ?? "—", [data.suppliers]);
  const projectName = useCallback((id: string) => obras.find((o) => o.id === id)?.nome ?? "—", [obras]);
  const etapaNome = useCallback(
    (id?: string) => (id ? obras.flatMap((o) => o.etapas).find((e) => e.id === id)?.nome : undefined),
    [obras],
  );
  const pendencies = useMemo(() => derivarPendencias(data), [data]);
  const alerts = useMemo(() => derivarAlertas(data, pendencies, projectName, supplierName), [data, pendencies, projectName, supplierName]);

  const refresh = useCallback(() => qc.invalidateQueries({ queryKey: comprasQueryKey }), [qc]);
  const log = useCallback(
    async (purchaseId: string, descricao: string) => {
      check(await supabase.from("compra_historico").insert({ compra_id: purchaseId, descricao, usuario_nome: quem }));
    },
    [quem],
  );
  const upload = useCallback(async (pasta: string, file: File) => {
    const ext = file.name.includes(".") ? file.name.split(".").pop() : "bin";
    const path = `${pasta}/${crypto.randomUUID()}.${ext}`;
    check(await supabase.storage.from(BUCKET_COMPRAS).upload(path, file, file.type ? { contentType: file.type } : undefined));
    return path;
  }, []);

  const addSupplier = useCallback(
    async (input: NewSupplierInput) => {
      const row = check<Tables<"fornecedores">>(
        await supabase.from("fornecedores").insert({ nome: input.name.trim(), cnpj: input.cnpj.trim(), telefone: input.phone.trim(), email: input.email.trim() }).select().single(),
      );
      await refresh();
      return { id: row.id, name: row.nome, cnpj: row.cnpj, phone: row.telefone, email: row.email };
    },
    [refresh],
  );

  const addPurchase = useCallback(
    async (input: NewPurchaseInput) => {
      const row = check<Tables<"compras">>(
        await supabase
          .from("compras")
          .insert({
            obra_id: input.projectId,
            setor: input.sectorId,
            categoria: input.categoryId,
            fornecedor_id: input.supplierId,
            descricao: input.description,
            data_compra: input.purchaseDate,
            forma_pagamento: input.paymentMethod,
            status: input.status,
            numero_nota: input.invoiceNumber ?? null,
            numero_pedido: input.orderNumber ?? null,
            centro_custo: input.costCenterId ?? null,
            etapa_id: input.etapaId ?? null,
            observacoes: input.notes ?? "",
            desconto: input.discount,
            frete: input.freight,
            outros_custos: input.otherCosts,
            created_by_nome: quem,
          })
          .select()
          .single(),
      );
      try {
        check(
          await supabase.from("compra_itens").insert(
            input.items.map((it, ordem) => ({ compra_id: row.id, ordem, descricao: it.description, quantidade: it.quantity, unidade: it.unit, preco_unitario: it.unitPrice })),
          ),
        );
      } catch (e) {
        await supabase.from("compras").delete().eq("id", row.id); // sem itens a compra não fica pela metade
        throw e;
      }
      await log(row.id, "cadastrou a compra.");
      await refresh();
      const itens = input.items.map((it, i) => ({ id: String(i), purchaseId: row.id, description: it.description, quantity: it.quantity, unit: it.unit, unitPrice: it.unitPrice, totalPrice: round2(it.quantity * it.unitPrice) }));
      return mapPurchase(row, itens);
    },
    [log, quem, refresh],
  );

  const addInvoice = useCallback(
    async (input: NewInvoiceInput) => {
      const path = input.file ? await upload("notas", input.file) : null;
      const row = check<Tables<"notas_fiscais">>(
        await supabase
          .from("notas_fiscais")
          .insert({
            compra_id: input.purchaseId ?? null,
            obra_id: input.projectId,
            setor: input.sectorId,
            categoria: input.categoryId,
            fornecedor_id: input.supplierId,
            numero: input.invoiceNumber,
            data_emissao: input.issueDate,
            valor: input.value,
            status: input.purchaseId ? "Vinculada" : "Arquivada",
            arquivo_path: path,
            arquivo_nome: input.file?.name ?? "",
          })
          .select()
          .single(),
      );
      if (path && input.file) {
        check(
          await supabase.from("compra_documentos").insert({
            compra_id: input.purchaseId ?? null,
            nota_id: row.id,
            tipo: "Nota fiscal",
            nome: input.file.name,
            arquivo_path: path,
            tamanho: input.file.size,
            enviado_por_nome: quem,
          }),
        );
      }
      if (input.purchaseId) {
        check(await supabase.from("compras").update({ numero_nota: input.invoiceNumber }).eq("id", input.purchaseId));
        await log(input.purchaseId, `anexou a nota fiscal ${input.invoiceNumber}.`);
      }
      await refresh();
      return {
        id: row.id,
        purchaseId: row.compra_id ?? undefined,
        projectId: row.obra_id,
        sectorId: row.setor,
        categoryId: row.categoria,
        supplierId: row.fornecedor_id,
        invoiceNumber: row.numero,
        issueDate: row.data_emissao,
        value: Number(row.valor),
        filePath: row.arquivo_path ?? undefined,
        fileName: row.arquivo_nome || "—",
        status: row.status as DocumentStatus,
      };
    },
    [log, quem, refresh, upload],
  );

  const addDocument = useCallback(
    async (purchaseId: string, type: PurchaseDocumentType, file: File) => {
      const path = await upload(`compras/${purchaseId}`, file);
      check(await supabase.from("compra_documentos").insert({ compra_id: purchaseId, tipo: type, nome: file.name, arquivo_path: path, tamanho: file.size, enviado_por_nome: quem }));
      await log(purchaseId, `anexou ${type.toLowerCase()} (${file.name}).`);
      await refresh();
    },
    [log, quem, refresh, upload],
  );

  const openFile = useCallback(async (path: string, download?: string) => {
    // Abre a aba antes do await: navegadores bloqueiam window.open fora do clique.
    const aba = download ? null : window.open("", "_blank");
    const { data: signed, error } = await supabase.storage.from(BUCKET_COMPRAS).createSignedUrl(path, 600, download ? { download } : undefined);
    if (error || !signed) {
      aba?.close();
      throw new Error(error?.message ?? "Não foi possível abrir o arquivo.");
    }
    if (aba) aba.location.href = signed.signedUrl;
    else window.location.href = signed.signedUrl;
  }, []);

  const markAsPaid = useCallback(
    async (purchaseId: string) => {
      check(await supabase.from("compras").update({ status: "Pago" }).eq("id", purchaseId));
      check(await supabase.from("notas_fiscais").update({ status: "Conferida" }).eq("compra_id", purchaseId));
      await log(purchaseId, "marcou o pagamento como realizado.");
      await refresh();
    },
    [log, refresh],
  );

  const setStatus = useCallback(
    async (purchaseId: string, status: PurchaseStatus) => {
      check(await supabase.from("compras").update({ status }).eq("id", purchaseId));
      await log(purchaseId, `alterou o status para "${status}".`);
      await refresh();
    },
    [log, refresh],
  );

  const linkStage = useCallback(
    async (purchaseId: string, etapaId: string | null) => {
      check(await supabase.from("compras").update({ etapa_id: etapaId }).eq("id", purchaseId));
      await log(purchaseId, etapaId ? `vinculou a compra à etapa "${etapaNome(etapaId) ?? ""}".` : "desvinculou a compra da etapa.");
      await refresh();
    },
    [etapaNome, log, refresh],
  );

  const duplicatePurchase = useCallback(
    async (purchaseId: string) => {
      const p = data.purchases.find((x) => x.id === purchaseId);
      if (!p) return undefined;
      const copy = await addPurchase({
        projectId: p.projectId,
        sectorId: p.sectorId,
        categoryId: p.categoryId,
        supplierId: p.supplierId,
        description: p.description,
        purchaseDate: todayISO(),
        paymentMethod: p.paymentMethod,
        status: "Solicitada",
        ...(p.orderNumber ? { orderNumber: p.orderNumber } : {}),
        ...(p.costCenterId ? { costCenterId: p.costCenterId } : {}),
        ...(p.etapaId ? { etapaId: p.etapaId } : {}),
        ...(p.notes ? { notes: p.notes } : {}),
        discount: p.discount,
        freight: p.freight,
        otherCosts: p.otherCosts,
        items: data.items.filter((i) => i.purchaseId === p.id).map((i) => ({ description: i.description, quantity: i.quantity, unit: i.unit, unitPrice: i.unitPrice })),
      });
      await log(copy.id, `duplicou a compra ${p.code}.`);
      return copy;
    },
    [addPurchase, data.items, data.purchases, log],
  );

  const deletePurchase = useCallback(
    async (purchaseId: string) => {
      const paths = data.documents.filter((d) => d.purchaseId === purchaseId && !d.invoiceId && d.filePath).map((d) => d.filePath!);
      check(await supabase.from("compras").delete().eq("id", purchaseId));
      // Notas fiscais ficam no arquivo (compra_id vira nulo); só os anexos próprios da compra saem do bucket.
      if (paths.length) await supabase.storage.from(BUCKET_COMPRAS).remove(paths);
      await refresh();
    },
    [data.documents, refresh],
  );

  const value = useMemo<ComprasContextValue>(
    () => ({
      ...data,
      isLoading,
      projects,
      obras,
      pendencies,
      alerts,
      supplierName,
      projectName,
      etapaNome,
      addSupplier,
      addPurchase,
      addInvoice,
      addDocument,
      openFile,
      markAsPaid,
      setStatus,
      linkStage,
      duplicatePurchase,
      deletePurchase,
      itemsOf: (id) => data.items.filter((i) => i.purchaseId === id),
      documentsOf: (id) => data.documents.filter((d) => d.purchaseId === id),
      historyOf: (id) => data.history.filter((h) => h.purchaseId === id),
      invoiceOf: (id) => data.invoices.find((i) => i.purchaseId === id),
    }),
    [addDocument, addInvoice, addPurchase, addSupplier, alerts, data, deletePurchase, duplicatePurchase, etapaNome, isLoading, linkStage, markAsPaid, obras, openFile, pendencies, projectName, projects, setStatus, supplierName],
  );

  return <ComprasContext.Provider value={value}>{children}</ComprasContext.Provider>;
}

export function useCompras() {
  const ctx = useContext(ComprasContext);
  if (!ctx) throw new Error("useCompras deve ser usado dentro de ComprasProvider");
  return ctx;
}
