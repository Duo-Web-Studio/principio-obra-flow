import { cn } from "@/lib/utils";
import type { ItemStatus } from "@/types/analysis";

const styles: Record<string, string> = {
  "Gerado pela IA": "bg-structural/10 text-structural",
  "Revisão necessária": "bg-warning/20 text-foreground",
  "Aprovado": "bg-success/10 text-success",
  "Alterado manualmente": "bg-primary/10 text-primary",
  "Descartado": "bg-concrete text-muted-foreground",
  "Resolvido": "bg-success/10 text-success",
  "Revisão técnica necessária": "bg-destructive/10 text-destructive",
  "Interpretado": "bg-success/10 text-success",
  "Pronto para análise": "bg-structural/10 text-structural",
  "Processando": "bg-primary/10 text-primary",
  "Pendente": "bg-warning/20 text-foreground",
  "Confirmada": "bg-success/10 text-success",
  "Alterada": "bg-primary/10 text-primary",
  "Em revisão": "bg-warning/20 text-foreground",
};

export function AnalysisStatusBadge({ status, className }: { status: ItemStatus | string; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium", styles[status] ?? "bg-concrete text-muted-foreground", className)}>
      <span className="size-1.5 rounded-full bg-current" />
      {status}
    </span>
  );
}
