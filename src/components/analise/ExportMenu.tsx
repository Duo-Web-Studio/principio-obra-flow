import { Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAnalysis } from "@/lib/analysis-store";
import { formatQty } from "@/data/analise-mock";

type Escopo = "materiais" | "servicos" | "memoria" | "pendencias" | "completo";

const ESCOPOS: { key: Escopo; label: string }[] = [
  { key: "materiais", label: "Materiais" },
  { key: "servicos", label: "Serviços" },
  { key: "memoria", label: "Memória de cálculo" },
  { key: "pendencias", label: "Pendências" },
  { key: "completo", label: "Quantitativo completo" },
];

function baixarCsv(nome: string, linhas: string[][]) {
  const csv = linhas.map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\n");
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  a.click();
  URL.revokeObjectURL(url);
}

export function ExportMenu() {
  const { analysis, materials, services, issues } = useAnalysis();

  const exportar = (escopo: Escopo, formato: "csv" | "pdf") => {
    if (formato === "pdf") {
      toast.success("Relatório em PDF gerado. Use a janela de impressão para salvar o arquivo.");
      setTimeout(() => window.print(), 200);
      return;
    }
    const linhas: string[][] = [];
    if (escopo === "materiais" || escopo === "completo") {
      linhas.push(["MATERIAIS"], ["Material", "Categoria", "Quantidade", "Unidade", "Etapa", "Origem", "Confiança", "Situação"]);
      materials.forEach((m) => linhas.push([m.material, m.category, formatQty(m.quantity), m.unit, m.stage, m.sourcesLabel, `${m.confidence}%`, m.status]));
    }
    if (escopo === "servicos" || escopo === "completo") {
      linhas.push([""], ["SERVIÇOS"], ["Serviço", "Etapa", "Quantidade", "Unidade", "Origem", "Confiança", "Situação"]);
      services.forEach((s) => linhas.push([s.service, s.stage, formatQty(s.quantity), s.unit, s.sourcesLabel, `${s.confidence}%`, s.status]));
    }
    if (escopo === "memoria" || escopo === "completo") {
      linhas.push([""], ["MEMÓRIA DE CÁLCULO"], ["Cálculo", "Passo", "Expressão", "Resultado"]);
      analysis.calculations.forEach((c) => c.steps.forEach((s) => linhas.push([c.title, s.label, s.expression, s.result])));
    }
    if (escopo === "pendencias" || escopo === "completo") {
      linhas.push([""], ["PENDÊNCIAS"], ["Tipo", "Título", "Impacto", "Situação"]);
      issues.forEach((i) => linhas.push([i.type, i.title, i.impact, i.status]));
    }
    baixarCsv(`analise-${analysis.id}-${escopo}.csv`, linhas);
    toast.success("Exportação concluída.");
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="rounded-xl">
          <Download className="mr-2 size-4" /> Exportar
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60 rounded-xl">
        <DropdownMenuLabel>Excel (CSV)</DropdownMenuLabel>
        {ESCOPOS.map((e) => (
          <DropdownMenuItem key={`x-${e.key}`} className="rounded-lg" onClick={() => exportar(e.key, "csv")}>
            {e.label}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuLabel>PDF</DropdownMenuLabel>
        <DropdownMenuItem className="rounded-lg" onClick={() => exportar("completo", "pdf")}>
          Quantitativo completo
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
