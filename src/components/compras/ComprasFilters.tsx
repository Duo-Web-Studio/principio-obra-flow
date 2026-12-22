import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { purchaseCategories, sectors } from "@/lib/compras-config";
import { useCompras } from "@/lib/compras-store";
import { purchaseStatuses } from "@/types/compras";

export interface FiltersState {
  query: string;
  projectId: string;
  sectorId: string;
  categoryId: string;
  supplierId: string;
  status: string;
}

export const emptyFilters: FiltersState = {
  query: "",
  projectId: "todas",
  sectorId: "todos",
  categoryId: "todas",
  supplierId: "todos",
  status: "todos",
};

interface Props {
  value: FiltersState;
  onChange: (next: FiltersState) => void;
  hideProject?: boolean;
  showStatus?: boolean;
}

export function ComprasFilters({ value, onChange, hideProject, showStatus = true }: Props) {
  const { projects, suppliers } = useCompras();
  const set = (patch: Partial<FiltersState>) => onChange({ ...value, ...patch });

  return (
    <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
      <div className="relative sm:col-span-2 lg:col-span-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={value.query}
          onChange={(e) => set({ query: e.target.value })}
          placeholder="Buscar por fornecedor, nota, item..."
          className="h-10 rounded-xl pl-9"
          aria-label="Buscar compras e notas"
        />
      </div>

      {!hideProject && (
        <Select value={value.projectId} onValueChange={(v) => set({ projectId: v })}>
          <SelectTrigger className="h-10 rounded-xl" aria-label="Filtrar por obra"><SelectValue placeholder="Obra" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todas">Todas as obras</SelectItem>
            {projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
          </SelectContent>
        </Select>
      )}

      <Select value={value.sectorId} onValueChange={(v) => set({ sectorId: v })}>
        <SelectTrigger className="h-10 rounded-xl" aria-label="Filtrar por setor"><SelectValue placeholder="Setor" /></SelectTrigger>
        <SelectContent>
          <SelectItem value="todos">Todos os setores</SelectItem>
          {sectors.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
        </SelectContent>
      </Select>

      <Select value={value.categoryId} onValueChange={(v) => set({ categoryId: v })}>
        <SelectTrigger className="h-10 rounded-xl" aria-label="Filtrar por categoria"><SelectValue placeholder="Categoria" /></SelectTrigger>
        <SelectContent>
          <SelectItem value="todas">Todas as categorias</SelectItem>
          {purchaseCategories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
        </SelectContent>
      </Select>

      <Select value={value.supplierId} onValueChange={(v) => set({ supplierId: v })}>
        <SelectTrigger className="h-10 rounded-xl" aria-label="Filtrar por fornecedor"><SelectValue placeholder="Fornecedor" /></SelectTrigger>
        <SelectContent>
          <SelectItem value="todos">Todos os fornecedores</SelectItem>
          {suppliers.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
        </SelectContent>
      </Select>

      {showStatus && (
        <Select value={value.status} onValueChange={(v) => set({ status: v })}>
          <SelectTrigger className="h-10 rounded-xl" aria-label="Filtrar por status"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os status</SelectItem>
            {purchaseStatuses.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}

export function applyFilters<T extends { projectId: string; sectorId: string; categoryId: string; supplierId: string }>(
  rows: T[],
  filters: FiltersState,
  searchText: (row: T) => string,
  statusOf?: (row: T) => string,
) {
  const q = filters.query.trim().toLowerCase();
  return rows.filter((row) => {
    if (filters.projectId !== "todas" && row.projectId !== filters.projectId) return false;
    if (filters.sectorId !== "todos" && row.sectorId !== filters.sectorId) return false;
    if (filters.categoryId !== "todas" && row.categoryId !== filters.categoryId) return false;
    if (filters.supplierId !== "todos" && row.supplierId !== filters.supplierId) return false;
    if (statusOf && filters.status !== "todos" && statusOf(row) !== filters.status) return false;
    if (q && !searchText(row).toLowerCase().includes(q)) return false;
    return true;
  });
}
