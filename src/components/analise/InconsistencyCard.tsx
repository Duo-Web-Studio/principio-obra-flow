import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AnalysisStatusBadge } from "./AnalysisStatusBadge";
import { SourceList } from "./SourceReference";
import { useAnalysis } from "@/lib/analysis-store";
import { cn } from "@/lib/utils";
import type { Issue } from "@/types/analysis";

export function InconsistencyCard({ issue }: { issue: Issue }) {
  const { resolveIssue } = useAnalysis();
  const [manual, setManual] = useState("");
  const [manualOpen, setManualOpen] = useState(false);

  const aplicar = (label: string, value: string) => {
    if (value === "manual") {
      setManualOpen(true);
      return;
    }
    resolveIssue(issue.id, label);
    toast.success("Inconsistência resolvida e quantitativos recalculados.");
  };

  const resolved = issue.status === "Resolvido";

  return (
    <div className={cn("surface p-5", resolved && "opacity-70")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={cn(
              "mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl",
              issue.severity === "Alta" ? "bg-destructive/10 text-destructive" : issue.severity === "Média" ? "bg-warning/20 text-foreground" : "bg-concrete text-muted-foreground",
            )}
          >
            <AlertTriangle className="size-4" strokeWidth={1.75} />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">{issue.type}</p>
            <h4 className="font-display text-lg font-bold tracking-tight">{issue.title}</h4>
            <p className="mt-1 text-sm text-muted-foreground">{issue.description}</p>
          </div>
        </div>
        <AnalysisStatusBadge status={issue.status} />
      </div>

      {issue.comparison && (
        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          {issue.comparison.map((c) => (
            <div key={c.label} className="rounded-xl border border-line bg-concrete/40 px-3 py-2">
              <p className="text-xs text-muted-foreground">{c.label}</p>
              <p className="font-display text-lg font-bold tabular-nums">{c.value}</p>
            </div>
          ))}
        </div>
      )}

      <p className="mt-3 text-sm">
        <span className="text-muted-foreground">Impacto: </span>
        <span className="font-medium">{issue.impact}</span>
      </p>

      <SourceList sources={issue.sources} className="mt-3" />

      {!resolved && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {issue.options.map((o) => (
            <Button key={o.label} variant={o.value === "manual" ? "ghost" : "outline"} size="sm" className="rounded-xl" onClick={() => aplicar(o.label, o.value)}>
              {o.label}
            </Button>
          ))}
        </div>
      )}

      {manualOpen && !resolved && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Input value={manual} onChange={(e) => setManual(e.target.value)} placeholder="Informe o valor correto" className="h-10 w-52 rounded-xl" />
          <Button
            size="sm"
            className="rounded-xl"
            onClick={() => {
              if (!manual.trim()) return;
              resolveIssue(issue.id, `Definido manualmente: ${manual}`);
              toast.success("Valor alterado e quantitativos recalculados.");
              setManualOpen(false);
            }}
          >
            Aplicar
          </Button>
        </div>
      )}
    </div>
  );
}
