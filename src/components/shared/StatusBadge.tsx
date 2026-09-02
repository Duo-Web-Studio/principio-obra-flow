import { cn } from "@/lib/utils";

type Status =
  | "Concluído"
  | "Concluída"
  | "Em andamento"
  | "Não iniciado"
  | "Planejado"
  | "Planejada"
  | "Disponível"
  | "Planejar"
  | "Comprar"
  | "Comprado"
  | "Processado"
  | "Processando"
  | "Necessidade identificada"
  | "Cotação"
  | "Aprovado"
  | "Recebido"
  | string;

const styles: Record<string, string> = {
  "Concluído": "bg-success/10 text-success",
  "Concluída": "bg-success/10 text-success",
  "Em andamento": "bg-primary/10 text-primary",
  "Não iniciado": "bg-concrete text-muted-foreground",
  "Planejado": "bg-structural/10 text-structural",
  "Planejada": "bg-structural/10 text-structural",
  "Disponível": "bg-success/10 text-success",
  "Planejar": "bg-warning/20 text-foreground",
  "Comprar": "bg-primary/10 text-primary",
  "Comprado": "bg-structural/10 text-structural",
  "Processado": "bg-success/10 text-success",
  "Processando": "bg-primary/10 text-primary",
  "Necessidade identificada": "bg-primary/10 text-primary",
  "Cotação": "bg-warning/20 text-foreground",
  "Aprovado": "bg-structural/10 text-structural",
  "Recebido": "bg-success/10 text-success",
};

export function StatusBadge({ status, className, dot = true }: { status: Status; className?: string; dot?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium", styles[status] ?? "bg-concrete text-muted-foreground", className)}>
      {dot && <span className="size-1.5 rounded-full bg-current" />}
      {status}
    </span>
  );
}
