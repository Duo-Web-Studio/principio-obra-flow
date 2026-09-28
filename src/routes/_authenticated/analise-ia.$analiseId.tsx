import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Calculator, Eye, FileStack, Layers3, Package, ShieldCheck, Send, TriangleAlert, Wrench } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard } from "@/components/shared/StatCard";
import { Reveal, SectionTitle } from "@/components/shared/Reveal";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AnalysisProvider, useAnalysis } from "@/lib/analysis-store";
import { AnalysisSummary } from "@/components/analise/AnalysisSummary";
import { StageCard } from "@/components/analise/StageCard";
import { ElementDetails } from "@/components/analise/ElementDetails";
import { QuantitativeTable } from "@/components/analise/QuantitativeTable";
import { CalculationMemory } from "@/components/analise/CalculationMemory";
import { ProjectViewer } from "@/components/analise/ProjectViewer";
import { InconsistencyCard } from "@/components/analise/InconsistencyCard";
import { AssumptionCard } from "@/components/analise/AssumptionCard";
import { IntegrationDialog } from "@/components/analise/IntegrationDialog";
import { ExportMenu } from "@/components/analise/ExportMenu";
import { ConfidenceBadge } from "@/components/analise/ConfidenceBadge";
import { AnalysisStatusBadge } from "@/components/analise/AnalysisStatusBadge";
import { ReasoningFlow } from "@/components/analise/ReasoningFlow";
import { DocumentViewer, DocumentViewerProvider } from "@/components/analise/DocumentViewer";
import type { AnalysisDocument, Calculation, ConstructiveElement } from "@/types/analysis";

export const Route = createFileRoute("/_authenticated/analise-ia/$analiseId")({
  head: () => ({
    meta: [
      { title: "Resultado da Análise Inteligente — Princípio Gestão de Obras" },
      { name: "description", content: "Quantitativos, serviços, elementos construtivos, memória de cálculo e inconsistências gerados pela interpretação técnica dos projetos." },
      { property: "og:title", content: "Resultado da Análise Inteligente — Princípio" },
      { property: "og:description", content: "Veja materiais, serviços, etapas, rastreabilidade e memória de cálculo gerados a partir dos projetos da obra." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <AnalysisProvider>
      <DocumentViewerProvider>
        <Page />
      </DocumentViewerProvider>
    </AnalysisProvider>
  ),
});

const ABAS = [
  { v: "resumo", l: "Resumo" },
  { v: "etapas", l: "Etapas" },
  { v: "elementos", l: "Elementos" },
  { v: "materiais", l: "Materiais" },
  { v: "servicos", l: "Serviços" },
  { v: "memoria", l: "Memória de cálculo" },
  { v: "inconsistencias", l: "Inconsistências" },
  { v: "documentos", l: "Documentos" },
];

function Page() {
  const { analysis, elements, issues, assumptions, pendencias, integrated } = useAnalysis();
  const [tab, setTab] = useState("resumo");
  const [calc, setCalc] = useState<Calculation | null>(null);
  const [viewer, setViewer] = useState<ConstructiveElement | null>(null);
  const [integrar, setIntegrar] = useState(false);
  const [doc, setDoc] = useState<AnalysisDocument | null>(null);
  const [disciplina, setDisciplina] = useState("Todas");

  const disciplinasDocs = Array.from(new Set(analysis.documents.map((d) => String(d.discipline))));
  const documentosFiltrados = analysis.documents.filter((d) => disciplina === "Todas" || d.discipline === disciplina);


  const abrirMemoria = (calculationId?: string) => {
    const c = analysis.calculations.find((x) => x.id === calculationId) ?? analysis.calculations[0] ?? null;
    setCalc(c);
  };
  const abrirOrigem = (elementId?: string) => {
    const e = elements.find((x) => x.id === elementId || x.code === elementId) ?? elements[0] ?? null;
    setViewer(e);
  };

  return (
    <div>
      <PageHeader
        eyebrow="Análise Inteligente de Projetos"
        title="Resultado da Análise Inteligente"
        description={`${analysis.projectName} · ${analysis.documents.length} arquivos analisados · ${analysis.createdAt} · ${analysis.status}`}
        actions={
          <>
            <Button asChild variant="ghost" className="rounded-xl">
              <Link to="/analise-ia"><ArrowLeft className="mr-2 size-4" /> Voltar</Link>
            </Button>
            <ExportMenu />
            <Button className="rounded-xl" onClick={() => setIntegrar(true)}>
              <Send className="mr-2 size-4" /> Enviar dados para a obra
            </Button>
          </>
        }
      />

      {integrated.length > 0 && (
        <div className="mb-5 rounded-2xl border border-success/30 bg-success/10 px-4 py-3 text-sm">
          Dados aprovados integrados em: <b>{integrated.join(", ")}</b>.
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-6">
        <StatCard label="Elementos" numericValue={analysis.totals.elementos} format={(v) => Math.round(v).toLocaleString("pt-BR")} icon={<Layers3 className="size-4" />} />
        <StatCard label="Materiais" numericValue={analysis.totals.materiais} icon={<Package className="size-4" />} delay={0.05} />
        <StatCard label="Serviços" numericValue={analysis.totals.servicos} icon={<Wrench className="size-4" />} delay={0.1} />
        <StatCard label="Etapas" numericValue={analysis.totals.etapas} icon={<Calculator className="size-4" />} delay={0.15} />
        <StatCard label="Pendências" numericValue={pendencias} icon={<TriangleAlert className="size-4" />} delay={0.2} />
        <StatCard label="Confiança" numericValue={analysis.confidence} format={(v) => `${Math.round(v)}%`} progress={analysis.confidence} tone="primary" icon={<ShieldCheck className="size-4" />} delay={0.25} />
      </div>

      <Tabs value={tab} onValueChange={setTab} className="mt-6">
        <div className="-mx-4 overflow-x-auto px-4 scrollbar-thin md:mx-0 md:px-0">
          <TabsList className="w-max rounded-xl">
            {ABAS.map((a) => (
              <TabsTrigger key={a.v} value={a.v} className="rounded-lg">{a.l}</TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent value="resumo" className="mt-5 space-y-5">
          <AnalysisSummary onVerPendencias={() => setTab("inconsistencias")} />
          <Reveal className="surface p-5">
            <SectionTitle title="Fluxo de raciocínio do sistema" />
            <ReasoningFlow />
          </Reveal>
        </TabsContent>

        <TabsContent value="etapas" className="mt-5">
          <div className="grid gap-3 lg:grid-cols-2">
            {analysis.stages.map((s, i) => (
              <StageCard key={s.id} stage={s} delay={i * 0.03} />
            ))}
          </div>
        </TabsContent>

        <TabsContent value="elementos" className="mt-5">
          <ElementDetails onSeeSource={abrirOrigem} onOpenMemory={abrirMemoria} />
        </TabsContent>

        <TabsContent value="materiais" className="mt-5">
          <QuantitativeTable kind="material" onOpenMemory={abrirMemoria} onSeeSource={abrirOrigem} />
        </TabsContent>

        <TabsContent value="servicos" className="mt-5">
          <QuantitativeTable kind="servico" onOpenMemory={abrirMemoria} onSeeSource={abrirOrigem} />
        </TabsContent>

        <TabsContent value="memoria" className="mt-5">
          <div className="grid gap-3 lg:grid-cols-2">
            {analysis.calculations.map((c) => (
              <Reveal key={c.id} className="surface p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h4 className="font-display text-lg font-bold tracking-tight">{c.title}</h4>
                    <p className="text-xs text-muted-foreground">
                      {[c.elementCode, c.floor, c.room].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <ConfidenceBadge value={c.confidence} />
                </div>
                <p className="mt-3 font-display text-2xl font-bold tabular-nums">
                  {c.result} <span className="text-sm font-medium text-muted-foreground">{c.unit}</span>
                </p>
                <Button variant="outline" className="mt-4 w-full rounded-xl" onClick={() => setCalc(c)}>
                  <Calculator className="mr-2 size-4" /> Ver memória de cálculo
                </Button>
              </Reveal>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="inconsistencias" className="mt-5 space-y-5">
          <div className="space-y-3">
            {issues.map((i) => (
              <InconsistencyCard key={i.id} issue={i} />
            ))}
          </div>
          <div>
            <SectionTitle title="Premissas utilizadas pela IA" />
            <div className="space-y-3">
              {assumptions.map((a) => (
                <AssumptionCard key={a.id} assumption={a} />
              ))}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="documentos" className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Disciplina</span>
            {["Todas", ...disciplinasDocs].map((d) => (
              <button
                key={d}
                onClick={() => setDisciplina(d)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                  disciplina === d ? "border-primary bg-primary text-primary-foreground" : "border-line bg-card text-muted-foreground hover:bg-concrete/50"
                }`}
              >
                {d}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto rounded-2xl border border-line scrollbar-thin">
            <table className="w-full min-w-[880px] text-sm">
              <thead>
                <tr className="bg-concrete/70 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3">Documento</th>
                  <th className="px-4 py-3">Tipo</th>
                  <th className="px-4 py-3">Disciplina</th>
                  <th className="px-4 py-3">Revisão</th>
                  <th className="px-4 py-3">Elementos identificados</th>
                  <th className="px-4 py-3">Situação</th>
                  <th className="px-4 py-3 text-right">Arquivo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {documentosFiltrados.map((d) => (
                  <tr
                    key={d.id}
                    onClick={() => setDoc(d)}
                    className="cursor-pointer bg-card transition-colors hover:bg-concrete/40"
                  >
                    <td className="px-4 py-3 font-medium">
                      <span className="flex items-center gap-2">
                        <FileStack className="size-4 text-muted-foreground" /> {d.name}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{d.type}</td>
                    <td className="px-4 py-3 text-muted-foreground">{d.discipline}</td>
                    <td className="px-4 py-3 tabular-nums">{d.revision}</td>
                    <td className="px-4 py-3 tabular-nums">{d.elementsFound}</td>
                    <td className="px-4 py-3"><AnalysisStatusBadge status={d.status} /></td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        className="rounded-xl"
                        onClick={(e) => { e.stopPropagation(); setDoc(d); }}
                      >
                        <Eye className="mr-2 size-4" /> Ver documento
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground">
            Clique em um documento para ver o arquivo enviado à IA e tudo o que foi extraído dele.
          </p>
        </TabsContent>
      </Tabs>

      <p className="mt-6 text-xs text-muted-foreground">
        Análise gerada por IA. Recomenda-se validação técnica antes da utilização em orçamento ou execução.
      </p>

      <CalculationMemory calculation={calc} onOpenChange={(o) => !o && setCalc(null)} onSeeSource={(code) => abrirOrigem(code)} />
      <ProjectViewer element={viewer} onOpenChange={(o) => !o && setViewer(null)} />
      <DocumentViewer document={doc} onOpenChange={(o) => !o && setDoc(null)} />
      <IntegrationDialog open={integrar} onOpenChange={setIntegrar} />
    </div>
  );
}
