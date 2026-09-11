import { Equal, Eye, History } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { ConfidenceBadge } from "./ConfidenceBadge";
import { AnalysisStatusBadge } from "./AnalysisStatusBadge";
import { SourceReference } from "./SourceReference";
import { useAnalysis } from "@/lib/analysis-store";
import type { Calculation } from "@/types/analysis";

interface Props {
  calculation: Calculation | null;
  onOpenChange: (open: boolean) => void;
  onSeeSource?: (elementCode: string) => void;
}

export function CalculationMemory({ calculation, onOpenChange, onSeeSource }: Props) {
  const { changeLog, elements } = useAnalysis();
  const element = calculation?.elementCode ? elements.find((e) => e.code === calculation.elementCode) : undefined;
  const logs = element ? (changeLog[element.id] ?? []) : [];

  return (
    <Sheet open={!!calculation} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-xl">
        {calculation && (
          <>
            <SheetHeader>
              <SheetTitle className="font-display text-2xl font-bold tracking-tight">Memória de cálculo</SheetTitle>
              <SheetDescription>
                {calculation.title}
                {calculation.floor ? ` · ${calculation.floor}` : ""}
                {calculation.room ? ` · ${calculation.room}` : ""}
              </SheetDescription>
            </SheetHeader>

            <div className="mt-6 space-y-6">
              <section>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Dados utilizados</h4>
                <div className="space-y-3">
                  {calculation.inputs.map((input) => (
                    <div key={input.label} className="rounded-2xl border border-line p-3">
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="text-sm text-muted-foreground">{input.label}</p>
                        <p className="font-display text-lg font-bold tabular-nums">{input.value}</p>
                      </div>
                      {input.assumption && (
                        <p className="mt-1 text-xs font-medium text-primary">Premissa utilizada — precisa de confirmação</p>
                      )}
                      <SourceReference source={input.source} className="mt-2" />
                    </div>
                  ))}
                </div>
              </section>

              <section>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Cálculo</h4>
                <div className="space-y-2">
                  {calculation.steps.map((s) => (
                    <div key={s.label} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-concrete/60 px-3 py-2.5 text-sm">
                      <span className="text-muted-foreground">{s.label}</span>
                      <span className="flex items-center gap-2 font-medium tabular-nums">
                        {s.expression}
                        <Equal className="size-3.5 text-muted-foreground" />
                        <span className="font-display text-base font-bold">{s.result}</span>
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-2xl bg-graphite p-4 text-primary-foreground">
                <p className="text-xs uppercase tracking-[0.14em] text-primary-foreground/60">Resultado</p>
                <p className="kpi mt-1 text-3xl text-primary-foreground">
                  {calculation.result} <span className="text-xl text-primary">{calculation.unit}</span>
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <ConfidenceBadge value={calculation.confidence} />
                  <AnalysisStatusBadge status={calculation.status} />
                </div>
              </section>

              {calculation.assumptions?.length ? (
                <section>
                  <h4 className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Premissas</h4>
                  <ul className="space-y-1.5 text-sm text-muted-foreground">
                    {calculation.assumptions.map((a) => (
                      <li key={a} className="rounded-xl border border-line px-3 py-2">
                        {a}
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {logs.length > 0 && (
                <section>
                  <h4 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    <History className="size-3.5" /> Histórico de alterações
                  </h4>
                  <ol className="space-y-2 text-sm">
                    {logs.map((l) => (
                      <li key={l.id} className="rounded-xl border border-line px-3 py-2">
                        <p className="text-xs text-muted-foreground">{l.at}</p>
                        <p className="text-foreground">{l.description}</p>
                      </li>
                    ))}
                  </ol>
                </section>
              )}

              {element && onSeeSource && (
                <Button variant="outline" className="w-full rounded-xl" onClick={() => onSeeSource(element.code)}>
                  <Eye className="mr-2 size-4" /> Ver origem no projeto
                </Button>
              )}
              <p className="pb-6 text-xs text-muted-foreground">
                Análise gerada por IA. Recomenda-se validação técnica antes da utilização em orçamento ou execução.
              </p>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
