import { cn } from "@/lib/utils";
import type { DocumentStatus, PurchaseStatus } from "@/types/compras";

const styles: Record<string, string> = {
  Solicitada: "bg-warning/20 text-foreground",
  Aprovada: "bg-structural/10 text-structural",
  Comprada: "bg-primary/10 text-primary",
  "Aguardando entrega": "bg-warning/20 text-foreground",
  Entregue: "bg-structural/10 text-structural",
  Pago: "bg-success/10 text-success",
  Cancelada: "bg-concrete text-muted-foreground",
  Arquivada: "bg-success/10 text-success",
  Conferida: "bg-success/10 text-success",
  Vinculada: "bg-structural/10 text-structural",
  Pendente: "bg-warning/20 text-foreground",
  "Sem comprovante": "bg-warning/20 text-foreground",
  "Pagamento pendente": "bg-primary/10 text-primary",
  Aberta: "bg-warning/20 text-foreground",
  "Em análise": "bg-primary/10 text-primary",
  Resolvida: "bg-success/10 text-success",
};

export function PurchaseStatusBadge({
  status,
  className,
}: {
  status: PurchaseStatus | DocumentStatus | string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium",
        styles[status] ?? "bg-concrete text-muted-foreground",
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-current" />
      {status}
    </span>
  );
}
