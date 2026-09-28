import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { Reveal, SectionTitle } from "@/components/shared/Reveal";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FileUpload } from "@/components/analise/FileUpload";
import { DocumentClassifier } from "@/components/analise/DocumentClassifier";
import { AnalysisProgress } from "@/components/analise/AnalysisProgress";
import { analysisService, type DraftDocument } from "@/lib/analysis-service";
import { obraDemo } from "@/data/analise-mock";
import { useDemo } from "@/lib/demo-store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/analise-ia/nova")({
  head: () => ({
    meta: [
      { title: "Nova análise de projetos — Princípio Gestão de Obras" },
      { name: "description", content: "Selecione a obra, envie os projetos em PDF e DWG e inicie a interpretação técnica por Inteligência Artificial." },
      { property: "og:title", content: "Nova análise de projetos — Princípio" },
      { property: "og:description", content: "Envie os projetos da obra e deixe a IA gerar quantitativos, serviços e memória de cálculo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

const PASSOS = ["Obra", "Projetos", "Análise"];

function Page() {
  const navigate = useNavigate();
  const { obras } = useDemo();
  const [passo, setPasso] = useState(0);
  const [obraId, setObraId] = useState(obraDemo.id);
  const [docs, setDocs] = useState<DraftDocument[]>([]);
  const [analisando, setAnalisando] = useState(false);

  const obraSelecionada = obras.find((o) => o.id === obraId);
  const info = obraSelecionada
    ? { nome: obraSelecionada.nome, cliente: obraSelecionada.tipo, endereco: obraSelecionada.local, area: obraSelecionada.area, responsavel: obraSelecionada.responsavel, status: obraSelecionada.status }
    : { nome: obraDemo.nome, cliente: obraDemo.cliente, endereco: obraDemo.endereco, area: obraDemo.area, responsavel: obraDemo.responsavel, status: obraDemo.status };

  const receberArquivos = async (files: File[]) => {
    const novos = await Promise.all(files.map((f) => analysisService.uploadDocument({ name: f.name, size: f.size })));
    setDocs((p) => [...p, ...novos]);
    toast.success(`${novos.length} arquivo(s) adicionado(s) para interpretação.`);
  };

  const usarDemo = async () => {
    setDocs(await analysisService.demoDocuments());
    toast.success("Projetos da obra de demonstração carregados.");
  };

  const iniciar = async () => {
    await analysisService.startAnalysis("draft");
    setAnalisando(true);
    setPasso(2);
  };

  return (
    <div>
      <PageHeader
        eyebrow="Análise Inteligente de Projetos"
        title="Nova análise"
        description="Selecione a obra, envie os projetos e a Inteligência Artificial fará a interpretação técnica dos documentos."
        actions={
          <Button variant="ghost" className="rounded-xl" onClick={() => navigate({ to: "/analise-ia" })}>
            <ArrowLeft className="mr-2 size-4" /> Voltar
          </Button>
        }
      />

      <div className="mb-6 flex items-center gap-3">
        {PASSOS.map((p, i) => (
          <div key={p} className="flex items-center gap-3">
            <div className={cn("flex items-center gap-2 rounded-xl border border-line px-3 py-1.5 text-sm", i === passo ? "border-primary/40 bg-primary/10 text-foreground" : i < passo ? "text-muted-foreground" : "text-muted-foreground/70")}>
              <span className={cn("grid size-5 place-items-center rounded-full text-[11px] font-bold", i <= passo ? "bg-primary text-primary-foreground" : "bg-concrete text-muted-foreground")}>{i + 1}</span>
              {p}
            </div>
            {i < PASSOS.length - 1 && <span className="h-px w-6 bg-line" />}
          </div>
        ))}
      </div>

      {passo === 0 && (
        <Reveal className="surface max-w-2xl p-5">
          <SectionTitle title="Selecionar obra" />
          <Select value={obraId} onValueChange={setObraId}>
            <SelectTrigger className="h-11 rounded-xl">
              <SelectValue placeholder="Selecione a obra" />
            </SelectTrigger>
            <SelectContent className="rounded-xl">
              <SelectItem value={obraDemo.id} className="rounded-lg">{obraDemo.nome}</SelectItem>
              {obras.map((o) => (
                <SelectItem key={o.id} value={o.id} className="rounded-lg">{o.nome}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <dl className="mt-5 grid gap-3 sm:grid-cols-2">
            <Campo label="Cliente" value={info.cliente} />
            <Campo label="Endereço" value={info.endereco} />
            <Campo label="Área construída" value={info.area} />
            <Campo label="Responsável" value={info.responsavel} />
            <Campo label="Situação" value={info.status} />
            <Campo label="Pavimentos" value={obraId === obraDemo.id ? obraDemo.pavimentos : "—"} />
          </dl>

          <Button className="mt-5 rounded-xl" onClick={() => setPasso(1)}>
            Continuar <ArrowRight className="ml-2 size-4" />
          </Button>
        </Reveal>
      )}

      {passo === 1 && (
        <div className="space-y-5">
          <Reveal className="surface p-5">
            <FileUpload onFiles={receberArquivos} onUseDemo={usarDemo} />
          </Reveal>

          {docs.length > 0 && (
            <Reveal delay={0.05} className="surface p-5">
              <SectionTitle title={`Documentos enviados (${docs.length})`} />
              <DocumentClassifier
                documents={docs}
                onChange={(id, patch) => setDocs((p) => p.map((d) => (d.id === id ? { ...d, ...patch } : d)))}
                onRemove={(id) => setDocs((p) => p.filter((d) => d.id !== id))}
              />
            </Reveal>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="ghost" className="rounded-xl" onClick={() => setPasso(0)}>
              <ArrowLeft className="mr-2 size-4" /> Voltar
            </Button>
            <Button className="rounded-xl px-6" disabled={docs.length === 0} onClick={iniciar}>
              <Sparkles className="mr-2 size-4" /> Analisar projetos com IA
            </Button>
          </div>
        </div>
      )}

      {passo === 2 && analisando && (
        <AnalysisProgress
          totalArquivos={docs.length}
          onComplete={() => navigate({ to: "/analise-ia/$analiseId", params: { analiseId: "an-2026-0912" } })}
        />
      )}
    </div>
  );
}

function Campo({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line bg-concrete/40 px-3 py-2">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium text-foreground">{value}</dd>
    </div>
  );
}
