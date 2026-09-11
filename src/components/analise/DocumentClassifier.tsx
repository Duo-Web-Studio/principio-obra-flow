import { FileText, Ruler, X } from "lucide-react";
import { motion } from "motion/react";
import { AnalysisStatusBadge } from "./AnalysisStatusBadge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { DISCIPLINES, type Discipline } from "@/types/analysis";
import type { DraftDocument } from "@/lib/analysis-service";

interface Props {
  documents: DraftDocument[];
  onChange: (id: string, patch: Partial<DraftDocument>) => void;
  onRemove: (id: string) => void;
}

export function DocumentClassifier({ documents, onChange, onRemove }: Props) {
  return (
    <div className="space-y-3">
      {documents.map((doc, i) => (
        <motion.div
          key={doc.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: i * 0.04, ease: "easeOut" }}
          className="surface grid gap-4 p-4 lg:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))_auto] lg:items-end"
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-concrete">
              {doc.type === "DWG" ? <Ruler className="size-5 text-primary" strokeWidth={1.75} /> : <FileText className="size-5 text-structural" strokeWidth={1.75} />}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-foreground">{doc.name}</p>
              <p className="text-xs text-muted-foreground">
                {doc.type} · {doc.size}
              </p>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Disciplina</label>
            <Select value={doc.discipline} onValueChange={(v) => onChange(doc.id, { discipline: v as Discipline })}>
              <SelectTrigger className="h-10 rounded-xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                {DISCIPLINES.map((d) => (
                  <SelectItem key={d} value={d} className="rounded-lg">
                    {d}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Revisão</label>
            <Input value={doc.revision} onChange={(e) => onChange(doc.id, { revision: e.target.value })} className="h-10 rounded-xl" />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Situação</label>
            <AnalysisStatusBadge status={doc.status} />
          </div>

          <button
            onClick={() => onRemove(doc.id)}
            aria-label={`Remover ${doc.name}`}
            className="grid size-9 place-items-center justify-self-end rounded-xl text-muted-foreground transition-colors hover:bg-concrete hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </motion.div>
      ))}
    </div>
  );
}
