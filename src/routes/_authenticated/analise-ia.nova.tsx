import { useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, ArrowLeft, FileText, Loader2, Sparkles, Trash2, UploadCloud } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { Reveal, SectionTitle } from "@/components/shared/Reveal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { obrasQuery } from "@/lib/obras-api";
import { DISCIPLINAS } from "@/lib/ia/agentes";
import { criarAnalise } from "@/lib/ia/ia-api";
import { iniciarVersao } from "@/lib/ia/orquestrador.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/analise-ia/nova")({
  head: () => ({
    meta: [
      { title: "Nova análise de projetos — Princípio Gestão de Obras" },
      { name: "description", content: "Selecione a obra, envie os projetos em PDF (e DWG com o PDF equivalente) e inicie a análise multiagente." },
      { property: "og:title", content: "Nova análise de projetos — Princípio" },
      { property: "og:description", content: "Envie os projetos da obra para a análise multiagente por IA." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

type Arquivo = { id: string; file: File; disciplina: string };
const base = (n: string) => n.replace(/\.[^.]+$/, "").toLowerCase();
const isDwg = (n: string) => n.toLowerCase().endsWith(".dwg");

function Page() {
  const navigate = useNavigate();
  const { data: obras = [] } = useQuery(obrasQuery);
  const iniciar = useServerFn(iniciarVersao);
  const [obraId, setObraId] = useState("");
  const [nome, setNome] = useState("");
  const [arquivos, setArquivos] = useState<Arquivo[]>([]);
  const [enviando, setEnviando] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const adicionar = (files: FileList | File[]) => {
    const validos = [...files].filter((f) => /\.(pdf|dwg)$/i.test(f.name));
    if (validos.length < [...files].length) toast.error("Apenas arquivos PDF e DWG são aceitos.");
    setArquivos((p) => [...p, ...validos.map((file) => ({ id: crypto.randomUUID(), file, disciplina: "nao_classificado" }))]);
  };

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
        description="Escolha a obra e envie os projetos. Cada DWG precisa do PDF equivalente com o mesmo nome — a leitura é feita no PDF."
        actions={
          <Button variant="ghost" className="rounded-xl" onClick={() => navigate({ to: "/analise-ia" })}>
            <ArrowLeft className="mr-2 size-4" /> Voltar
          </Button>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[1fr_1.6fr]">
        <Reveal className="surface h-fit p-5">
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
            </div>
          )}
        </Reveal>

        <Reveal delay={0.05} className="surface p-5">
          <SectionTitle title={`Projetos (${arquivos.length})`} />
          <button
            type="button"
            onClick={() => input.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); adicionar(e.dataTransfer.files); }}
            className={cn("flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-line px-4 py-8 text-center transition-colors hover:border-primary/50", drag && "border-primary bg-primary/5")}
          >
            <UploadCloud className="size-8 text-primary" />
            <span className="text-sm font-medium">Arraste os arquivos ou clique para selecionar</span>
            <span className="text-xs text-muted-foreground">PDF e DWG · até 50 MB por arquivo</span>
          </button>
          <input ref={input} type="file" multiple accept=".pdf,.dwg" className="hidden" onChange={(e) => { if (e.target.files) adicionar(e.target.files); e.target.value = ""; }} />

          {arquivos.length > 0 && (
            <ul className="mt-4 divide-y divide-line rounded-2xl border border-line">
              {arquivos.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
                  <FileText className="size-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{a.file.name}</p>
                    <p className="text-xs text-muted-foreground">{(a.file.size / 1024 / 1024).toFixed(1)} MB · {isDwg(a.file.name) ? "DWG" : "PDF"}</p>
                  </div>
                  {!isDwg(a.file.name) && (
                    <Select value={a.disciplina} onValueChange={(v) => setArquivos((p) => p.map((x) => (x.id === a.id ? { ...x, disciplina: v } : x)))}>
                      <SelectTrigger className="h-9 w-44 rounded-lg text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent className="rounded-xl">
                        {DISCIPLINAS.map((d) => <SelectItem key={d.id} value={d.id} className="text-xs">{d.id === "nao_classificado" ? "IA classifica" : d.nome}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  )}
                  <Button variant="ghost" size="icon" className="size-8 rounded-lg" aria-label="Remover" onClick={() => setArquivos((p) => p.filter((x) => x.id !== a.id))}>
                    <Trash2 className="size-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )}

          {dwgSemPdf.length > 0 && (
            <div className="mt-4 flex gap-2 rounded-xl border border-warning/40 bg-warning/10 p-3 text-sm">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <p>Falta o PDF equivalente de: <b>{dwgSemPdf.map((d) => d.file.name).join(", ")}</b>. Envie um PDF com o mesmo nome para que seja lido.</p>
            </div>
          )}

          <Button className="mt-5 rounded-xl px-6" disabled={!temPdf || !obraId || !!enviando} onClick={analisar}>
            {enviando ? <><Loader2 className="mr-2 size-4 animate-spin" /> {enviando}</> : <><Sparkles className="mr-2 size-4" /> Iniciar análise multiagente</>}
          </Button>
        </Reveal>
      </div>
    </div>
  );
}
