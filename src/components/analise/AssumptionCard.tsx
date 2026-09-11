import { useState } from "react";
import { Lightbulb } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfidenceBadge } from "./ConfidenceBadge";
import { AnalysisStatusBadge } from "./AnalysisStatusBadge";
import { useAnalysis } from "@/lib/analysis-store";
import type { Assumption } from "@/types/analysis";

export function AssumptionCard({ assumption }: { assumption: Assumption }) {
  const { resolveAssumption } = useAnalysis();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(assumption.value);

  return (
    <div className="surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
            <Lightbulb className="size-4" strokeWidth={1.75} />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Premissa utilizada</p>
            <h4 className="font-display text-lg font-bold tracking-tight">{assumption.title}</h4>
            <p className="mt-1 text-sm text-muted-foreground">{assumption.description}</p>
          </div>
        </div>
        <AnalysisStatusBadge status={assumption.status} />
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        <div className="rounded-xl border border-line bg-concrete/40 px-3 py-2">
          <p className="text-xs text-muted-foreground">Valor adotado</p>
          <p className="font-display text-lg font-bold tabular-nums">{assumption.value}</p>
        </div>
        <div className="rounded-xl border border-line bg-concrete/40 px-3 py-2">
          <p className="text-xs text-muted-foreground">Origem da premissa</p>
          <p className="text-sm font-medium">{assumption.origin}</p>
        </div>
        <div className="rounded-xl border border-line bg-concrete/40 px-3 py-2">
          <p className="mb-1 text-xs text-muted-foreground">Confiança</p>
          <ConfidenceBadge value={assumption.confidence} />
        </div>
      </div>

      {assumption.status === "Pendente" && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            className="rounded-xl"
            onClick={() => {
              resolveAssumption(assumption.id, "Confirmada");
              toast.success("Premissa confirmada.");
            }}
          >
            Confirmar
          </Button>
          <Button size="sm" variant="outline" className="rounded-xl" onClick={() => setEditing((e) => !e)}>
            Alterar
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="rounded-xl"
            onClick={() => {
              resolveAssumption(assumption.id, "Em revisão");
              toast.info("Premissa enviada para revisão técnica.");
            }}
          >
            Solicitar revisão
          </Button>
        </div>
      )}

      {editing && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Input value={value} onChange={(e) => setValue(e.target.value)} className="h-10 w-40 rounded-xl" />
          <Button
            size="sm"
            className="rounded-xl"
            onClick={() => {
              resolveAssumption(assumption.id, "Alterada", value);
              setEditing(false);
              toast.success("Valor alterado e quantitativos recalculados.");
            }}
          >
            Salvar
          </Button>
        </div>
      )}
    </div>
  );
}
