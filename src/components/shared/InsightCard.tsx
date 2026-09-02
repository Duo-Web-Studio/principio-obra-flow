import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Sparkles } from "lucide-react";
import { insights } from "@/data/mock";
import { cn } from "@/lib/utils";

export function InsightCard({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <div className={cn("surface p-5", className)}>
      <div className="mb-4 flex items-center gap-2">
        <span className="grid size-7 place-items-center rounded-lg bg-primary/10 text-primary">
          <Sparkles className="size-3.5" strokeWidth={2} />
        </span>
        <h3 className="font-display text-lg font-bold tracking-tight text-foreground">Insights da obra</h3>
        <span className="ml-auto text-[11px] text-muted-foreground">Atualizado agora</span>
      </div>
      <ul className="flex flex-col divide-y divide-line">
        {insights.slice(0, compact ? 3 : 4).map((i) => (
          <li key={i.id}>
            <Link
              to={i.to}
              className="group flex items-start gap-3 py-3 text-sm text-foreground transition-colors first:pt-0 last:pb-0"
            >
              <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />
              <span className="flex-1 leading-snug">{i.texto}</span>
              <ArrowUpRight className="mt-0.5 size-4 shrink-0 text-muted-foreground opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
