// Listas fixas do módulo de compras (gravadas como texto em compras/notas_fiscais).
import type { CostCenter, PurchaseCategory, Sector } from "@/types/compras";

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

export const formatDate = (value: string | null | undefined) => {
  if (!value) return "—";
  const [y, m, d] = value.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
};

export const formatDateTime = (value: string) => {
  const d = new Date(value);
  return `${d.toLocaleDateString("pt-BR")} ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
};

export const formatSize = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

export const sectorName = (id: string) => sectors.find((s) => s.id === id)?.name ?? id;
export const categoryName = (id: string) => purchaseCategories.find((c) => c.id === id)?.name ?? id;
export const costCenterLabel = (id?: string) => {
  const cc = costCenters.find((c) => c.id === id);
  return cc ? `${cc.code} · ${cc.name}` : "—";
};

/**
 * Lê valor digitado no padrão brasileiro: "1.250,50" → 1250.5; "1250,5" → 1250.5; "1250.5" → 1250.5 (ponto decimal
 * só quando há 1–2 casas e nenhuma vírgula); "1.250" → 1250. Retorna NaN se não for número.
 */
export function parseValorBR(v: string): number {
  const s = v.trim().replace(/\s|R\$/g, "");
  if (!s) return NaN;
  if (s.includes(",")) return Number(s.replace(/\./g, "").replace(",", "."));
  if (/^\d+\.\d{1,2}$/.test(s)) return Number(s);
  return Number(s.replace(/\./g, ""));
}

/** Valor para preencher um campo de digitação: 54256.7 → "54.256,70". */
export const valorParaCampo = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
