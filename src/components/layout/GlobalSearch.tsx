import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Layers3, Package, ShoppingCart, Building2 } from "lucide-react";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { useDemo } from "@/lib/demo-store";
import { buscaResultados } from "@/data/mock";

const icons: Record<string, typeof Layers3> = { Etapa: Layers3, Material: Package, Compra: ShoppingCart, Obra: Building2 };

export function GlobalSearch() {
  const { searchOpen, setSearchOpen } = useDemo();
  const navigate = useNavigate();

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

  const groups = ["Etapa", "Material", "Compra", "Obra"];

  return (
    <CommandDialog open={searchOpen} onOpenChange={setSearchOpen}>
      <CommandInput placeholder="Buscar etapa, serviço, material ou compra..." />
      <CommandList>
        <CommandEmpty>Nenhum resultado encontrado.</CommandEmpty>
        {groups.map((g) => (
          <CommandGroup key={g} heading={g + "s"}>
            {buscaResultados
              .filter((r) => r.tipo === g)
              .map((r) => {
                const Icon = icons[r.tipo] ?? Layers3;
                return (
                  <CommandItem
                    key={r.titulo}
                    value={`${r.titulo} ${r.tipo}`}
                    onSelect={() => {
                      setSearchOpen(false);
                      navigate({ to: r.to });
                    }}
                    className="rounded-lg"
                  >
                    <Icon className="mr-2 size-4 text-muted-foreground" />
                    <div className="flex-1">
                      <p className="text-sm font-medium">{r.titulo}</p>
                      <p className="text-xs text-muted-foreground">{r.detalhe}</p>
                    </div>
                    <span className="rounded-md bg-concrete px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{r.tipo}</span>
                  </CommandItem>
                );
              })}
          </CommandGroup>
        ))}
      </CommandList>
    </CommandDialog>
  );
}
