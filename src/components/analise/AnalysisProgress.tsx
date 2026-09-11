import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { passosProcessamento } from "@/data/analise-mock";

interface Props {
  totalArquivos: number;
  onComplete: () => void;
}

const TOTAL = passosProcessamento.length;
const ELEMENTOS = 1284;

export function AnalysisProgress({ totalArquivos, onComplete }: Props) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (step >= TOTAL) {
      const t = setTimeout(onComplete, 700);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setStep((s) => s + 1), step === 0 ? 500 : 620);
    return () => clearTimeout(t);
  }, [step, onComplete]);

  const progresso = Math.min(100, Math.round((step / TOTAL) * 100));
  const atual = passosProcessamento[Math.min(step, TOTAL - 1)]!;
  const arquivos = Math.min(totalArquivos, Math.round((step / TOTAL) * totalArquivos));
  const elementos = Math.round((step / TOTAL) * ELEMENTOS);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="surface p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">Motor de interpretação técnica</p>
        <h2 className="mt-1 font-display text-2xl font-bold tracking-tight md:text-3xl">Análise dos projetos</h2>
        <div className="mt-4 flex items-end justify-between gap-4">
          <p className="text-sm text-muted-foreground">{atual.detail}</p>
          <span className="kpi text-3xl text-primary">{progresso}%</span>
        </div>
        <ProgressBar value={progresso} size="lg" className="mt-3" />
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4 text-sm">
          <div>
            <p className="kpi text-2xl">{arquivos}</p>
            <p className="text-xs text-muted-foreground">arquivos processados</p>
          </div>
          <div>
            <p className="kpi text-2xl">{elementos.toLocaleString("pt-BR")}</p>
            <p className="text-xs text-muted-foreground">elementos identificados</p>
          </div>
        </div>
      </div>

      <div className="surface p-5">
        <ol className="space-y-2.5">
          {passosProcessamento.map((p, i) => {
            const done = i < step;
            const running = i === step;
            return (
              <motion.li
                key={p.label}
                animate={{ opacity: done || running ? 1 : 0.45 }}
                className="flex items-center gap-3 text-sm"
              >
                <span
                  className={cn(
                    "grid size-6 shrink-0 place-items-center rounded-full border",
                    done && "border-success bg-success/10 text-success",
                    running && "border-primary bg-primary/10 text-primary",
                    !done && !running && "border-line text-muted-foreground",
                  )}
                >
                  {done ? <Check className="size-3.5" /> : running ? <Loader2 className="size-3.5 animate-spin" /> : <span className="size-1.5 rounded-full bg-current" />}
                </span>
                <span className={cn("font-medium", done ? "text-foreground" : running ? "text-foreground" : "text-muted-foreground")}>{p.label}</span>
              </motion.li>
            );
          })}
        </ol>
      </div>
      <p className="text-center text-xs text-muted-foreground">
        Análise gerada por IA. Recomenda-se validação técnica antes da utilização em orçamento ou execução.
      </p>
    </div>
  );
}
