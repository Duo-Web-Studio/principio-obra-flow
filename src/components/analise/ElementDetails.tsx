import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ConfidenceBadge } from "./ConfidenceBadge";
import { AnalysisStatusBadge } from "./AnalysisStatusBadge";
import { ReviewActions } from "./ReviewActions";
import { sourceLabel } from "./SourceReference";
import { useAnalysis } from "@/lib/analysis-store";

const ALL = "__todos__";

interface Props {
  onSeeSource: (elementId: string) => void;
  onOpenMemory: (calculationId?: string) => void;
}

export function ElementDetails({ onSeeSource, onOpenMemory }: Props) {
  const { elements, approve } = useAnalysis();
  const [busca, setBusca] = useState("");
  const [pavimento, setPavimento] = useState(ALL);
  const [categoria, setCategoria] = useState(ALL);

  const pavimentos = Array.from(new Set(elements.map((e) => e.floor)));
  const categorias = Array.from(new Set(elements.map((e) => e.category)));

  const rows = useMemo(
    () =>
      elements.filter((e) => {
        if (busca && !`${e.type} ${e.code} ${e.room}`.toLowerCase().includes(busca.toLowerCase())) return false;
        if (pavimento !== ALL && e.floor !== pavimento) return false;
        if (categoria !== ALL && e.category !== categoria) return false;
        return true;
      }),
    [elements, busca, pavimento, categoria],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar elemento, código ou ambiente..." className="h-10 rounded-xl pl-9" />
        </div>
        <Select value={pavimento} onValueChange={setPavimento}>
          <SelectTrigger className="h-10 w-auto min-w-[150px] rounded-xl">
            <SelectValue placeholder="Pavimento" />
          </SelectTrigger>
          <SelectContent className="rounded-xl">
            <SelectItem value={ALL} className="rounded-lg">Pavimento: todos</SelectItem>
            {pavimentos.map((p) => (
              <SelectItem key={p} value={p} className="rounded-lg">{p}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={categoria} onValueChange={setCategoria}>
          <SelectTrigger className="h-10 w-auto min-w-[150px] rounded-xl">
            <SelectValue placeholder="Categoria" />
          </SelectTrigger>
          <SelectContent className="rounded-xl">
            <SelectItem value={ALL} className="rounded-lg">Categoria: todas</SelectItem>
            {categorias.map((c) => (
              <SelectItem key={c} value={c} className="rounded-lg">{c}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-line scrollbar-thin">
        <table className="w-full min-w-[980px] text-sm">
          <thead>
            <tr className="bg-concrete/70 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <th className="px-4 py-3 font-semibold">Elemento</th>
              <th className="px-4 py-3 font-semibold">Código</th>
              <th className="px-4 py-3 font-semibold">Categoria</th>
              <th className="px-4 py-3 font-semibold">Pavimento</th>
              <th className="px-4 py-3 font-semibold">Ambiente</th>
              <th className="px-4 py-3 font-semibold">Dimensão</th>
              <th className="px-4 py-3 font-semibold">Origem</th>
              <th className="px-4 py-3 font-semibold">Confiança</th>
              <th className="px-4 py-3 font-semibold">Situação</th>
              <th className="px-4 py-3 text-right font-semibold">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((e) => (
              <tr key={e.id} className="bg-card transition-colors hover:bg-concrete/40">
                <td className="px-4 py-3 font-medium text-foreground">{e.type}</td>
                <td className="px-4 py-3 font-display text-base font-bold">{e.code}</td>
                <td className="px-4 py-3 text-muted-foreground">{e.category}</td>
                <td className="px-4 py-3 text-muted-foreground">{e.floor}</td>
                <td className="px-4 py-3 text-muted-foreground">{e.room}</td>
                <td className="px-4 py-3 tabular-nums text-foreground">{e.dimensionLabel}</td>
                <td className="max-w-[220px] truncate px-4 py-3 text-muted-foreground" title={e.sources.map(sourceLabel).join(" | ")}>
                  {e.sources[0]?.sheet ?? e.sources[0]?.layer ?? e.sources[0]?.documentName}
                </td>
                <td className="px-4 py-3">
                  <ConfidenceBadge value={e.confidence} />
                </td>
                <td className="px-4 py-3">
                  <AnalysisStatusBadge status={e.status} />
                </td>
                <td className="px-4 py-3">
                  <ReviewActions
                    approved={e.status === "Aprovado"}
                    onApprove={() => {
                      approve("elemento", e.id);
                      toast.success("Elemento validado com sucesso.");
                    }}
                    onSource={() => onSeeSource(e.id)}
                    onMemory={e.calculationId ? () => onOpenMemory(e.calculationId) : undefined}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
