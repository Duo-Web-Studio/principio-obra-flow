import { createFileRoute, Link } from "@tanstack/react-router";
import { Sparkles } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Reveal, SectionTitle } from "@/components/shared/Reveal";
import { Button } from "@/components/ui/button";
import { ReasoningFlow } from "@/components/analise/ReasoningFlow";
import { useQuery } from "@tanstack/react-query";
import { analisesQuery } from "@/lib/ia/ia-api";

export const Route = createFileRoute("/_authenticated/analise-ia/")({
  head: () => ({
    meta: [
      { title: "Análise Inteligente de Projetos — Princípio Gestão de Obras" },
      {
        name: "description",
        content: "Interpretação técnica de projetos em PDF com geração automática de quantitativos, serviços, etapas e memória de cálculo.",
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
  return (
    <div>
      <PageHeader
        eyebrow="Motor de interpretação técnica de projetos"
        title="Análise Inteligente de Projetos"
        description="Transforme projetos técnicos em quantitativos, serviços e informações estruturadas da obra utilizando Inteligência Artificial."
        actions={
          <Button asChild className="rounded-xl">
            <Link to="/analise-ia/nova">
              <Sparkles className="mr-2 size-4" /> Nova análise
            </Link>
          </Button>
        }
      />

      <MinhasAnalises />

      <Reveal className="surface mt-5 p-5">
        <SectionTitle title="Como a IA interpreta os projetos" />
        <ReasoningFlow />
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
