import { FileText, Ruler } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Source } from "@/types/analysis";

export function sourceLabel(s: Source) {
  const parts: string[] = [s.documentName];
  if (s.layer) parts.push(`Layer ${s.layer}`);
  if (s.entity) parts.push(s.entity);
  if (s.sheet) parts.push(`Prancha ${s.sheet}`);
  if (s.page) parts.push(`Página ${s.page}`);
  return parts.join(" · ");
}

export function SourceReference({ source, className }: { source: Source; className?: string }) {
  const Icon = source.type === "DWG" ? Ruler : FileText;
  return (
    <div className={cn("flex items-start gap-2 rounded-xl border border-line bg-concrete/50 px-3 py-2", className)}>
      <Icon className="mt-0.5 size-3.5 shrink-0 text-primary" strokeWidth={1.75} />
      <div className="min-w-0 text-xs">
        <p className="truncate font-medium text-foreground">{source.documentName}</p>
        <p className="text-muted-foreground">
          {[source.layer && `Layer ${source.layer}`, source.entity, source.sheet && `Prancha ${source.sheet}`, source.page && `Página ${source.page}`]
            .filter(Boolean)
            .join(" · ") || (source.type === "DWG" ? "Geometria CAD" : "Documento PDF")}
        </p>
      </div>
    </div>
  );
}

export function SourceList({ sources, className }: { sources: Source[]; className?: string }) {
  return (
    <div className={cn("grid gap-2 sm:grid-cols-2", className)}>
      {sources.map((s, i) => (
        <SourceReference key={`${s.documentId}-${i}`} source={s} />
      ))}
    </div>
  );
}
