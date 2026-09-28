import { ChevronDown } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { ObraView } from "@/lib/obras-api";

export function ObraSelect({ obras, value, onChange }: { obras: ObraView[]; value: ObraView; onChange: (id: string) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex h-10 items-center gap-2 rounded-xl border border-line bg-card px-3.5 text-sm font-medium transition-colors hover:border-border">
        <span className="size-2 rounded-full bg-primary" />
        <span className="max-w-[180px] truncate sm:max-w-none">{value.nome}</span>
        <ChevronDown className="size-4 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="rounded-xl">
        {obras.map((o) => (
          <DropdownMenuItem key={o.id} onClick={() => onChange(o.id)} className="rounded-lg">{o.nome}</DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function pickObra(obras: ObraView[], id?: string) {
  const ativas = obras.filter((o) => !o.arquivada);
  return obras.find((o) => o.id === id) ?? ativas[0] ?? obras[0];
}
