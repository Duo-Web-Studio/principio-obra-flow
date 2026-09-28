import { createFileRoute, Link } from "@tanstack/react-router";
import { BrainCircuit, FileStack, History, Layers3, Package, ShieldCheck, Sparkles, Wrench } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard } from "@/components/shared/StatCard";
import { Reveal, SectionTitle } from "@/components/shared/Reveal";
import { Button } from "@/components/ui/button";
import { ReasoningFlow } from "@/components/analise/ReasoningFlow";
import { ConfidenceBadge } from "@/components/analise/ConfidenceBadge";
import { AnalysisStatusBadge } from "@/components/analise/AnalysisStatusBadge";
import { analiseDemo, historicoAnalises, revisaoDetectada } from "@/data/analise-mock";
import { useQuery } from "@tanstack/react-query";
import { analisesQuery } from "@/lib/ia/ia-api";

export const Route = createFileRoute("/_authenticated/analise-ia/")({
  head: () => ({
    meta: [
      { title: "Análise Inteligente de Projetos — Princípio Gestão de Obras" },
      {
        name: "description",
        content: "Interpretação técnica de projetos em PDF e DWG com geração automática de quantitativos, serviços, etapas e memória de cálculo.",
      },
      { property: "og:title", content: "Análise Inteligente de Projetos — Princípio" },
      { property: "og:description", content: "Transforme projetos técnicos em quantitativos e informações estruturadas da obra com Inteligência Artificial." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

function Page() {
  const t = analiseDemo.totals;
  return (
    <div>
      <PageHeader
        eyebrow="Motor de interpretação técnica de projetos"
        title="Análise Inteligente de Projetos"
        description="Transforme projetos técnicos em quantitativos, serviços e informações estruturadas da obra utilizando Inteligência Artificial."
        actions={
          <>
            <Button asChild variant="outline" className="rounded-xl">
              <Link to="/analise-ia/$analiseId" params={{ analiseId: analiseDemo.id }} hash="historico">
                <History className="mr-2 size-4" /> Histórico de análises
              </Link>
            </Button>
            <Button asChild className="rounded-xl">
              <Link to="/analise-ia/nova">
                <Sparkles className="mr-2 size-4" /> Nova análise
              </Link>
            </Button>
          </>
        }
      />

      <MinhasAnalises />

      <p className="mb-3 mt-8 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Demonstração</p>
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-6">
        <StatCard label="Documentos" numericValue={analiseDemo.documents.length} hint="arquivos PDF e DWG" icon={<FileStack className="size-4" />} />
        <StatCard label="Elementos identificados" numericValue={t.elementos} format={(v) => Math.round(v).toLocaleString("pt-BR")} icon={<Layers3 className="size-4" />} delay={0.05} />
        <StatCard label="Materiais" numericValue={t.materiais} icon={<Package className="size-4" />} delay={0.1} />
        <StatCard label="Serviços" numericValue={t.servicos} icon={<Wrench className="size-4" />} delay={0.15} />
        <StatCard label="Pendências" numericValue={t.pendencias} icon={<BrainCircuit className="size-4" />} delay={0.2} />
        <StatCard label="Confiança geral" numericValue={analiseDemo.confidence} format={(v) => `${Math.round(v)}%`} progress={analiseDemo.confidence} tone="primary" icon={<ShieldCheck className="size-4" />} delay={0.25} />
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Reveal className="surface p-5">
          <SectionTitle title="Como a IA interpreta os projetos" />
          <ReasoningFlow />
        </Reveal>

        <Reveal delay={0.1} className="surface p-5">
          <SectionTitle title="Nova revisão detectada" />
          <p className="text-sm text-muted-foreground">
            Projeto <b className="text-foreground">{revisaoDetectada.disciplina}</b> atualizado de{" "}
            <b className="text-foreground">{revisaoDetectada.de}</b> para <b className="text-foreground">{revisaoDetectada.para}</b>.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Mini label="Modificados" value={revisaoDetectada.modificados} />
            <Mini label="Removidos" value={revisaoDetectada.removidos} />
            <Mini label="Adicionados" value={revisaoDetectada.adicionados} />
            <Mini label="Quantitativos impactados" value={revisaoDetectada.quantitativosImpactados} />
          </div>
          <Button variant="outline" className="mt-4 w-full rounded-xl" disabled>
            Comparar revisões (em breve)
          </Button>
        </Reveal>
      </div>

      <Reveal delay={0.15} className="surface mt-5 p-5" >
        <div id="historico" className="scroll-mt-24">
          <SectionTitle title="Histórico de análises" />
        </div>
        <div className="overflow-x-auto rounded-2xl border border-line scrollbar-thin">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="bg-concrete/70 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-3">Obra</th>
                <th className="px-4 py-3">Data</th>
                <th className="px-4 py-3">Documentos</th>
                <th className="px-4 py-3">Elementos</th>
                <th className="px-4 py-3">Confiança</th>
                <th className="px-4 py-3">Situação</th>
                <th className="px-4 py-3 text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {historicoAnalises.map((h) => (
                <tr key={h.id} className="bg-card transition-colors hover:bg-concrete/40">
                  <td className="px-4 py-3 font-medium">{h.obra}</td>
                  <td className="px-4 py-3 text-muted-foreground tabular-nums">{h.data}</td>
                  <td className="px-4 py-3 tabular-nums">{h.documentos}</td>
                  <td className="px-4 py-3 tabular-nums">{h.elementos.toLocaleString("pt-BR")}</td>
                  <td className="px-4 py-3"><ConfidenceBadge value={h.confianca} /></td>
                  <td className="px-4 py-3"><AnalysisStatusBadge status={h.status} /></td>
                  <td className="px-4 py-3 text-right">
                    <Button asChild variant="ghost" size="sm" className="rounded-lg">
                      <Link to="/analise-ia/$analiseId" params={{ analiseId: h.id }}>Abrir</Link>
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Reveal>

      <p className="mt-5 text-xs text-muted-foreground">
        Análise gerada por IA. Recomenda-se validação técnica antes da utilização em orçamento ou execução.
      </p>
    </div>
  );
}

const STATUS_REAL: Record<string, string> = { rascunho: "Rascunho", processando: "Processando", revisao: "Em revisão", erro: "Com erro", enviada: "Enviada à obra" };

function MinhasAnalises() {
  const { data = [], isLoading } = useQuery(analisesQuery);
  return (
    <div className="surface p-5">
      <SectionTitle title="Análises das obras" />
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : data.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma análise ainda. Clique em “Nova análise” para enviar os projetos de uma obra.</p>
      ) : (
        <ul className="divide-y divide-line">
          {data.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{a.nome || "Análise"}</p>
                <p className="text-xs text-muted-foreground">{a.obras?.nome} · versão {a.versao_atual} · {new Date(a.created_at).toLocaleDateString("pt-BR")}</p>
              </div>
              <span className="rounded-full bg-concrete px-2.5 py-1 text-xs">{STATUS_REAL[a.status] ?? a.status}</span>
              <Button asChild variant="ghost" size="sm" className="rounded-lg"><Link to="/analise-ia/projeto/$id" params={{ id: a.id }}>Abrir</Link></Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Mini({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-line bg-concrete/40 px-3 py-2">
      <p className="font-display text-xl font-bold tabular-nums">{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}
