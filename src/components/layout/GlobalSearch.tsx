import { useEffect, useMemo } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Building2, Layers3, ListChecks, ShoppingCart, Truck } from "lucide-react";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { useDemo } from "@/lib/demo-store";
import { useCompras } from "@/lib/compras-store";
import { formatBRL } from "@/data/mock";
import { fmtDate, obrasQuery } from "@/lib/obras-api";
import { useSession } from "@/routes/_authenticated/route";

type Tipo = "Obra" | "Etapa" | "Serviço" | "Compra" | "Fornecedor";
interface Resultado { id: string; tipo: Tipo; titulo: string; detalhe: string; ir: () => void }

const icons: Record<Tipo, typeof Layers3> = { Obra: Building2, Etapa: Layers3, Serviço: ListChecks, Compra: ShoppingCart, Fornecedor: Truck };
const grupos: { tipo: Tipo; titulo: string }[] = [
  { tipo: "Obra", titulo: "Obras" },
  { tipo: "Etapa", titulo: "Etapas" },
  { tipo: "Serviço", titulo: "Serviços" },
  { tipo: "Compra", titulo: "Compras" },
  { tipo: "Fornecedor", titulo: "Fornecedores" },
];

export function GlobalSearch() {
  const { searchOpen, setSearchOpen } = useDemo();
  const navigate = useNavigate();
  const isAdmin = useSession().role === "admin";
  const { data: obras = [] } = useQuery({ ...obrasQuery, enabled: searchOpen && isAdmin });
  const { purchases, suppliers, supplierName, projectName } = useCompras();

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setSearchOpen(!searchOpen);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [searchOpen, setSearchOpen]);

  const resultados = useMemo<Resultado[]>(() => {
    if (!searchOpen) return [];
    const out: Resultado[] = [];
    // O perfil Compras só acessa a área de compras: obras, etapas e serviços ficam fora da busca dele.
    if (isAdmin) {
      for (const o of obras) {
        out.push({ id: o.id, tipo: "Obra", titulo: o.nome, detalhe: `${o.progresso}% concluído${o.local ? ` · ${o.local}` : ""}`, ir: () => navigate({ to: "/obras/$id", params: { id: o.id } }) });
        for (const e of o.etapas) {
          out.push({ id: e.id, tipo: "Etapa", titulo: e.nome, detalhe: `${o.nome} · ${e.progresso}% concluído`, ir: () => navigate({ to: "/etapas", search: { obra: o.id, etapa: e.id } }) });
          for (const s of e.servicos) {
            out.push({
              id: s.id,
              tipo: "Serviço",
              titulo: s.nome,
              detalhe: `${o.nome} · ${e.nome} · ${s.progresso}%${s.inicio ? ` · início ${fmtDate(s.inicio)}` : ""}`,
              ir: () => navigate({ to: "/obras/$id/etapas/$etapaId/$servicoId", params: { id: o.id, etapaId: e.id, servicoId: s.id } }),
            });
          }
        }
      }
    }
    for (const p of purchases) {
      out.push({
        id: p.id,
        tipo: "Compra",
        titulo: `${p.code} · ${p.description}`,
        detalhe: `${supplierName(p.supplierId)} · ${projectName(p.projectId)} · ${p.status} · ${formatBRL(p.totalValue)}`,
        ir: () => navigate({ to: "/compras-notas/compra/$compraId", params: { compraId: p.id } }),
      });
    }
    for (const f of suppliers) {
      out.push({ id: f.id, tipo: "Fornecedor", titulo: f.name, detalhe: f.cnpj ? `CNPJ ${f.cnpj}` : "Fornecedor", ir: () => navigate({ to: "/compras-notas/fornecedor/$fornecedorId", params: { fornecedorId: f.id } }) });
    }
    return out;
  }, [searchOpen, isAdmin, obras, purchases, suppliers, supplierName, projectName, navigate]);

  return (
    <CommandDialog open={searchOpen} onOpenChange={setSearchOpen}>
      <CommandInput placeholder="Buscar obra, etapa, serviço, compra ou fornecedor..." />
      <CommandList>
        <CommandEmpty>Nenhum resultado encontrado.</CommandEmpty>
        {grupos.map((g) => {
          const itens = resultados.filter((r) => r.tipo === g.tipo);
          if (!itens.length) return null;
          const Icon = icons[g.tipo];
          return (
            <CommandGroup key={g.tipo} heading={g.titulo}>
              {itens.map((r) => (
                <CommandItem
                  key={r.id}
                  value={`${r.titulo} ${r.detalhe} ${r.tipo} ${r.id}`}
                  onSelect={() => {
                    setSearchOpen(false);
                    r.ir();
                  }}
                  className="rounded-lg"
                >
                  <Icon className="mr-2 size-4 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{r.titulo}</p>
                    <p className="truncate text-xs text-muted-foreground">{r.detalhe}</p>
                  </div>
                  <span className="rounded-md bg-concrete px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{r.tipo}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          );
        })}
      </CommandList>
    </CommandDialog>
  );
}
