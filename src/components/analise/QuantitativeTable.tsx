import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ConfidenceBadge } from "./ConfidenceBadge";
import { AnalysisStatusBadge } from "./AnalysisStatusBadge";
import { ReviewActions } from "./ReviewActions";
import { useAnalysis } from "@/lib/analysis-store";
import { formatQty } from "@/data/analise-mock";
import { confidenceLevel } from "@/types/analysis";

interface Props {
  kind: "material" | "servico";
  onOpenMemory: (calculationId?: string) => void;
  onSeeSource: (elementId?: string) => void;
}

const ALL = "__todos__";

export function QuantitativeTable({ kind, onOpenMemory, onSeeSource }: Props) {
  const { materials, services, approve, approveMany, updateQuantity } = useAnalysis();
  const [busca, setBusca] = useState("");
  const [etapa, setEtapa] = useState(ALL);
  const [pavimento, setPavimento] = useState(ALL);
  const [categoria, setCategoria] = useState(ALL);
  const [disciplina, setDisciplina] = useState(ALL);
  const [confianca, setConfianca] = useState(ALL);
  const [situacao, setSituacao] = useState(ALL);
  const [selected, setSelected] = useState<string[]>([]);
  const [editing, setEditing] = useState<{ id: string; value: string } | null>(null);

  const rows = useMemo(() => {
    const base =
      kind === "material"
        ? materials.map((m) => ({
            id: m.id,
            nome: m.material,
            categoria: m.category,
            quantidade: m.quantity,
            unidade: m.unit,
            etapa: m.stage,
            pavimento: m.floor,
            disciplina: m.discipline,
            origem: m.sourcesLabel,
            confianca: m.confidence,
            status: m.status,
            calculationId: m.calculationId,
            elementId: m.elementIds[0],
          }))
        : services.map((s) => ({
            id: s.id,
            nome: s.service,
            categoria: s.stage,
            quantidade: s.quantity,
            unidade: s.unit,
            etapa: s.stage,
            pavimento: s.floor,
            disciplina: s.discipline,
            origem: s.sourcesLabel,
            confianca: s.confidence,
            status: s.status,
            calculationId: s.calculationId,
            elementId: s.elementIds[0],
          }));

    return base.filter((r) => {
      if (busca && !r.nome.toLowerCase().includes(busca.toLowerCase())) return false;
      if (etapa !== ALL && r.etapa !== etapa) return false;
      if (pavimento !== ALL && r.pavimento !== pavimento) return false;
      if (categoria !== ALL && r.categoria !== categoria) return false;
      if (disciplina !== ALL && r.disciplina !== disciplina) return false;
      if (confianca !== ALL && confidenceLevel(r.confianca) !== confianca) return false;
      if (situacao !== ALL && r.status !== situacao) return false;
      return true;
    });
  }, [kind, materials, services, busca, etapa, pavimento, categoria, disciplina, confianca, situacao]);

  const unique = (key: "etapa" | "pavimento" | "categoria" | "disciplina") => {
    const base =
      kind === "material"
        ? materials.map((m) => ({ etapa: m.stage, pavimento: m.floor, categoria: m.category, disciplina: String(m.discipline) }))
        : services.map((s) => ({ etapa: s.stage, pavimento: s.floor, categoria: s.stage, disciplina: String(s.discipline) }));
    return Array.from(new Set(base.map((r) => r[key])));
  };

  const toggle = (id: string) => setSelected((p) => (p.includes(id) ? p.filter((i) => i !== id) : [...p, id]));

  const aprovarSelecionados = () => {
    approveMany(kind, selected);
    toast.success(`${selected.length} quantitativos aprovados com sucesso.`);
    setSelected([]);
  };

  const salvarEdicao = () => {
    if (!editing) return;
    const valor = Number(editing.value.replace(",", "."));
    if (!Number.isFinite(valor) || valor <= 0) {
      toast.error("Informe um valor numérico válido.");
      return;
    }
    updateQuantity(kind, editing.id, valor);
    toast.success("Valor alterado e quantitativos recalculados.");
    setEditing(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder={kind === "material" ? "Buscar material..." : "Buscar serviço..."}
            className="h-10 rounded-xl pl-9"
          />
        </div>
        <FilterSelect label="Etapa" value={etapa} onChange={setEtapa} options={unique("etapa")} />
        <FilterSelect label="Pavimento" value={pavimento} onChange={setPavimento} options={unique("pavimento")} />
        {kind === "material" && <FilterSelect label="Categoria" value={categoria} onChange={setCategoria} options={unique("categoria")} />}
        <FilterSelect label="Disciplina" value={disciplina} onChange={setDisciplina} options={unique("disciplina")} />
        <FilterSelect label="Confiança" value={confianca} onChange={setConfianca} options={["Alta confiança", "Média confiança", "Baixa confiança"]} />
        <FilterSelect
          label="Situação"
          value={situacao}
          onChange={setSituacao}
          options={["Gerado pela IA", "Revisão necessária", "Aprovado", "Alterado manualmente", "Descartado"]}
        />
      </div>

      {selected.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-concrete/60 px-4 py-3">
          <p className="text-sm text-muted-foreground">
            <b className="text-foreground">{selected.length}</b> itens selecionados
          </p>
          <Button size="sm" className="rounded-xl" onClick={aprovarSelecionados}>
            Aprovar selecionados
          </Button>
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-line scrollbar-thin">
        <table className="w-full min-w-[980px] text-sm">
          <thead>
            <tr className="bg-concrete/70 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <th className="w-10 px-3 py-3" />
              <th className="px-4 py-3 font-semibold">{kind === "material" ? "Material" : "Serviço"}</th>
              {kind === "material" && <th className="px-4 py-3 font-semibold">Categoria</th>}
              <th className="px-4 py-3 font-semibold">Quantidade</th>
              <th className="px-4 py-3 font-semibold">Unidade</th>
              <th className="px-4 py-3 font-semibold">Etapa</th>
              <th className="px-4 py-3 font-semibold">Pavimento</th>
              <th className="px-4 py-3 font-semibold">Origem</th>
              <th className="px-4 py-3 font-semibold">Confiança</th>
              <th className="px-4 py-3 font-semibold">Situação</th>
              <th className="px-4 py-3 text-right font-semibold">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.id} className="bg-card transition-colors hover:bg-concrete/40">
                <td className="px-3 py-3">
                  <Checkbox checked={selected.includes(r.id)} onCheckedChange={() => toggle(r.id)} aria-label={`Selecionar ${r.nome}`} />
                </td>
                <td className="px-4 py-3 font-medium text-foreground">{r.nome}</td>
                {kind === "material" && <td className="px-4 py-3 text-muted-foreground">{r.categoria}</td>}
                <td className="px-4 py-3">
                  {editing?.id === r.id ? (
                    <div className="flex items-center gap-1.5">
                      <Input
                        autoFocus
                        value={editing.value}
                        onChange={(e) => setEditing({ id: r.id, value: e.target.value })}
                        onKeyDown={(e) => e.key === "Enter" && salvarEdicao()}
                        className="h-8 w-24 rounded-lg"
                      />
                      <Button size="sm" className="h-8 rounded-lg" onClick={salvarEdicao}>
                        Salvar
                      </Button>
                    </div>
                  ) : (
                    <span className="font-display text-base font-bold tabular-nums">{formatQty(r.quantidade)}</span>
                  )}
                </td>
                <td className="px-4 py-3 text-muted-foreground">{r.unidade}</td>
                <td className="px-4 py-3 text-muted-foreground">{r.etapa}</td>
                <td className="px-4 py-3 text-muted-foreground">{r.pavimento}</td>
                <td className="px-4 py-3 text-muted-foreground">{r.origem}</td>
                <td className="px-4 py-3">
                  <ConfidenceBadge value={r.confianca} />
                </td>
                <td className="px-4 py-3">
                  <AnalysisStatusBadge status={r.status} />
                </td>
                <td className="px-4 py-3">
                  <ReviewActions
                    approved={r.status === "Aprovado"}
                    onApprove={() => {
                      approve(kind, r.id);
                      toast.success("Quantitativo aprovado com sucesso.");
                    }}
                    onEdit={() => setEditing({ id: r.id, value: String(r.quantidade).replace(".", ",") })}
                    onMemory={r.calculationId ? () => onOpenMemory(r.calculationId) : undefined}
                    onSource={r.elementId ? () => onSeeSource(r.elementId) : undefined}
                  />
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={11} className="px-4 py-10 text-center text-sm text-muted-foreground">
                  Nenhum item encontrado com os filtros selecionados.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function FilterSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: string[] }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-10 w-auto min-w-[130px] rounded-xl text-sm">
        <SelectValue placeholder={label} />
      </SelectTrigger>
      <SelectContent className="rounded-xl">
        <SelectItem value={ALL} className="rounded-lg">
          {label}: todos
        </SelectItem>
        {options.map((o) => (
          <SelectItem key={o} value={o} className="rounded-lg">
            {o}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
