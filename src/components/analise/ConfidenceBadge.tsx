import { cn } from "@/lib/utils";
import { confidenceLevel } from "@/types/analysis";

export function ConfidenceBadge({ value, compact = false, className }: { value: number; compact?: boolean; className?: string }) {
  const level = confidenceLevel(value);
  const tone =
    level === "Alta confiança"
      ? "bg-success/10 text-success"
      : level === "Média confiança"
        ? "bg-warning/20 text-foreground"
        : "bg-destructive/10 text-destructive";

  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium", tone, className)}>
      <span className="size-1.5 rounded-full bg-current" />
      <span className="tabular-nums font-semibold">{value}%</span>
      {!compact && <span className="hidden text-[11px] opacity-80 sm:inline">{level.replace(" confiança", "")}</span>}
    </span>
  );
}
