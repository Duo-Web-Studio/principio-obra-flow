import { ArrowRight } from "lucide-react";
import { Reveal } from "@/components/shared/Reveal";

const steps = [
  "Documento",
  "Elemento construtivo",
  "Geometria",
  "Medição",
  "Serviço",
  "Material",
  "Etapa da obra",
  "Quantitativo",
  "Planejamento / Orçamento",
];

export function ReasoningFlow() {
  return (
    <Reveal delay={0.1} className="surface p-5">
      <h3 className="font-display text-lg font-bold tracking-tight">Como a IA interpreta os projetos</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        Cada quantitativo nasce de uma cadeia rastreável, do documento enviado até o dado utilizável no planejamento.
      </p>
      <ol className="mt-4 flex flex-wrap items-center gap-2">
        {steps.map((s, i) => (
          <li key={s} className="flex items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-xl border border-line bg-concrete/60 px-3 py-2 text-xs font-medium text-foreground">
              <span className="grid size-5 place-items-center rounded-md bg-graphite text-[10px] font-bold text-primary-foreground">{i + 1}</span>
              {s}
            </span>
            {i < steps.length - 1 && <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" />}
          </li>
        ))}
      </ol>
    </Reveal>
  );
}
