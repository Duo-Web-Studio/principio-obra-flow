import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, ArrowLeft, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { Reveal, SectionTitle } from "@/components/shared/Reveal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { obrasQuery } from "@/lib/obras-api";
import { configDocumentalQuery, criarAnalise } from "@/lib/ia/ia-api";
import { iniciarVersao } from "@/lib/ia/orquestrador.functions";
import { OUTROS, UploadDisciplinas, type ArquivoLocal } from "@/components/analise/UploadDisciplinas";

export const Route = createFileRoute("/_authenticated/analise-ia/nova")({
  head: () => ({
    meta: [
      { title: "Nova análise de projetos — Princípio Gestão de Obras" },
      { name: "description", content: "Envie os projetos da obra organizados por disciplina e tipo de documento e inicie a leitura integral página por página." },
      { property: "og:title", content: "Nova análise de projetos — Princípio" },
      { property: "og:description", content: "Envie os projetos por disciplina para a análise multiagente por IA." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

const base = (n: string) => n.replace(/\.[^.]+$/, "").toLowerCase();
const isDwg = (n: string) => n.toLowerCase().endsWith(".dwg");

function Page() {
  const navigate = useNavigate();
  const { data: obras = [] } = useQuery(obrasQuery);
  const { data: config = [], isLoading: carregandoConfig } = useQuery(configDocumentalQuery);
  const iniciar = useServerFn(iniciarVersao);
  const [obraId, setObraId] = useState("");
  const [nome, setNome] = useState("");
  const [arquivos, setArquivos] = useState<ArquivoLocal[]>([]);
  const [enviando, setEnviando] = useState<string | null>(null);
  const pdfs = new Set(arquivos.filter((a) => !isDwg(a.file.name)).map((a) => base(a.file.name)));
  const dwgSemPdf = arquivos.filter((a) => isDwg(a.file.name) && !pdfs.has(base(a.file.name)));
  const temPdf = arquivos.some((a) => !isDwg(a.file.name));

  const analisar = async () => {
    if (!obraId) { toast.error("Selecione a obra."); return; }
    try {
      const obra = obras.find((o) => o.id === obraId);
      const id = await criarAnalise(obraId, nome || `Análise ${obra?.nome ?? ""}`.trim(), arquivos, setEnviando);
      setEnviando("Iniciando os agentes…");
      await iniciar({ data: { analiseId: id } });
      navigate({ to: "/analise-ia/projeto/$id", params: { id } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível iniciar a análise.");
      setEnviando(null);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Análise Inteligente de Projetos"
        title="Nova análise"
        description="Envie os projetos da obra em cada disciplina, com qualquer nome ou organização. A IA identifica o conteúdo de cada arquivo; cada página será lida individualmente e conferida por uma segunda leitura."
        actions={
          <Button variant="ghost" className="rounded-xl" onClick={() => navigate({ to: "/analise-ia" })}>
            <ArrowLeft className="mr-2 size-4" /> Voltar
          </Button>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[1fr_2fr]">
        <Reveal className="surface h-fit p-5 lg:sticky lg:top-24">
          <SectionTitle title="Obra" />
          {obras.length === 0 ? (
            <p className="text-sm text-muted-foreground">Cadastre uma obra antes de iniciar uma análise.</p>
          ) : (
            <div className="grid gap-4">
              <div className="grid gap-1.5">
                <Label>Obra</Label>
                <Select value={obraId} onValueChange={setObraId}>
                  <SelectTrigger className="h-11 rounded-xl"><SelectValue placeholder="Selecione a obra" /></SelectTrigger>
                  <SelectContent className="rounded-xl">
                    {obras.map((o) => <SelectItem key={o.id} value={o.id} className="rounded-lg">{o.nome}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label>Nome da análise (opcional)</Label>
                <Input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Projetos executivos R01" className="h-11 rounded-xl" />
              </div>
              <div className="rounded-xl bg-concrete/50 p-3 text-xs text-muted-foreground">
                <p className="font-semibold text-foreground">{arquivos.length} arquivo(s)</p>
                {config.map((d) => {
                  const n = arquivos.filter((a) => a.disciplina === d.id).length;
                  return n ? <p key={d.id}>{d.nome}: {n}</p> : null;
                })}
                {arquivos.some((a) => a.disciplina === OUTROS) && <p>A classificar pela IA: {arquivos.filter((a) => a.disciplina === OUTROS).length}</p>}
              </div>
              {dwgSemPdf.length > 0 && (
                <div className="flex gap-2 rounded-xl border border-warning/40 bg-warning/10 p-3 text-xs">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                  <p>Falta o PDF equivalente de: <b>{dwgSemPdf.map((d) => d.file.name).join(", ")}</b>. Envie um PDF com o mesmo nome.</p>
                </div>
              )}
              <Button className="rounded-xl" disabled={!temPdf || !obraId || !!enviando} onClick={analisar}>
                {enviando ? <><Loader2 className="mr-2 size-4 shrink-0 animate-spin" /> <span className="truncate">{enviando}</span></> : <><Sparkles className="mr-2 size-4" /> Iniciar análise multiagente</>}
              </Button>
            </div>
          )}
        </Reveal>

        <Reveal delay={0.05} className="grid gap-3">
          <SectionTitle title="Projetos da obra" />
          {carregandoConfig && <Loader2 className="mx-auto size-5 animate-spin text-muted-foreground" />}
          {!carregandoConfig && <UploadDisciplinas disciplinas={config} arquivos={arquivos} setArquivos={setArquivos} />}
        </Reveal>
      </div>
    </div>
  );
}
