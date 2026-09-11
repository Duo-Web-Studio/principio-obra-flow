import { ArrowRight, Layers3 } from "lucide-react";
import { Reveal, SectionTitle } from "@/components/shared/Reveal";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { Button } from "@/components/ui/button";
import { useAnalysis } from "@/lib/analysis-store";

export function AnalysisSummary({ onVerPendencias }: { onVerPendencias: () => void }) {
  const { analysis, issues, pendencias } = useAnalysis();
  const abertos = issues.filter((i) => i.status !== "Resolvido").length;

  return (
    <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
      <Reveal className="surface p-5">
        <SectionTitle title="Projetos analisados" />
        <div className="space-y-3">
          {analysis.coverage.map((c) => (
            <div key={c.discipline}>
              <div className="mb-1.5 flex items-center justify-between text-sm">
                <span className="text-foreground">{c.discipline}</span>
                <span className="font-semibold tabular-nums">{c.coverage}%</span>
              </div>
              <ProgressBar value={c.coverage} />
            </div>
          ))}
        </div>

        <div className="mt-6 grid grid-cols-3 gap-3 border-t border-line pt-5">
          <Metric label="Materiais" value={analysis.totals.materiais} />
          <Metric label="Serviços" value={analysis.totals.servicos} />
          <Metric label="Elementos" value={analysis.totals.elementos} />
        </div>
      </Reveal>

      <div className="space-y-5">
        <Reveal delay={0.08} className="surface p-5">
          <SectionTitle title="Pendências" />
          <p className="kpi text-4xl text-primary">{pendencias}</p>
          <p className="mt-1 text-sm text-muted-foreground">itens precisam de revisão antes de alimentar o orçamento.</p>
          <Button variant="outline" className="mt-4 w-full rounded-xl" onClick={onVerPendencias}>
            Ver pendências <ArrowRight className="ml-2 size-4" />
          </Button>
        </Reveal>

        <Reveal delay={0.14} className="surface p-5">
          <SectionTitle title="Compatibilização por IA" />
          <p className="text-sm text-muted-foreground">
            <b className="text-foreground">{abertos || analysis.compatibility.conflitos}</b> possíveis conflitos encontrados entre projetos de
            disciplinas diferentes.
          </p>
          <div className="mt-4 rounded-2xl border border-line bg-concrete/40 p-3">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              <Layers3 className="size-3.5" /> {analysis.compatibility.elementoBase}
            </p>
            <ul className="mt-3 space-y-2 text-sm">
              {analysis.compatibility.relacoes.map((r) => (
                <li key={r.disciplina} className="flex gap-2">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
                  <span>
                    <b className="font-medium">{r.disciplina}:</b> <span className="text-muted-foreground">{r.descricao}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="kpi text-2xl">{value.toLocaleString("pt-BR")}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}
