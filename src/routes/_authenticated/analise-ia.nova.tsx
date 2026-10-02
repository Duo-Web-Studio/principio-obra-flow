import { useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, ArrowLeft, ChevronDown, FileText, Loader2, Plus, Sparkles, X } from "lucide-react";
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
import { cn } from "@/lib/utils";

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

type Arquivo = { id: string; file: File; disciplina: string; tipoId: string | null; tipoNome: string };
const base = (n: string) => n.replace(/\.[^.]+$/, "").toLowerCase();
const isDwg = (n: string) => n.toLowerCase().endsWith(".dwg");
const OUTROS = "nao_classificado";

function Campo({ titulo, arquivos, onAdd, onRemove }: { titulo: string; arquivos: Arquivo[]; onAdd: (f: FileList) => void; onRemove: (id: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); onAdd(e.dataTransfer.files); }}
      className={cn("min-w-0 rounded-xl border border-line p-3 transition-colors", drag && "border-primary bg-primary/5", arquivos.length > 0 && "border-primary/30")}
    >
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 truncate text-sm font-medium">{titulo}</p>
        <Button type="button" size="sm" variant="ghost" className="h-7 rounded-lg px-2 text-xs" onClick={() => input.current?.click()}>
          <Plus className="mr-1 size-3.5" /> Adicionar arquivos
        </Button>
      </div>
      <input ref={input} type="file" multiple accept=".pdf,.dwg" className="hidden" onChange={(e) => { if (e.target.files) onAdd(e.target.files); e.target.value = ""; }} />
      {arquivos.length > 0 && (
        <ul className="mt-2 space-y-1">
          {arquivos.map((a) => (
            <li key={a.id} className="flex items-center gap-2 rounded-lg bg-concrete/50 px-2 py-1 text-xs">
              <FileText className="size-3.5 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 truncate">{a.file.name}</span>
              <span className="text-muted-foreground">{(a.file.size / 1024 / 1024).toFixed(1)} MB</span>
              <button type="button" aria-label={`Remover ${a.file.name}`} onClick={() => onRemove(a.id)} className="rounded p-0.5 hover:bg-line"><X className="size-3.5" /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Page() {
  const navigate = useNavigate();
  const { data: obras = [] } = useQuery(obrasQuery);
  const { data: config = [], isLoading: carregandoConfig } = useQuery(configDocumentalQuery);
  const iniciar = useServerFn(iniciarVersao);
  const [obraId, setObraId] = useState("");
  const [nome, setNome] = useState("");
  const [arquivos, setArquivos] = useState<Arquivo[]>([]);
  const [enviando, setEnviando] = useState<string | null>(null);
  const [abertas, setAbertas] = useState<Record<string, boolean>>({ arquitetonico: true });

  const adicionar = (files: FileList, disciplina: string, tipoId: string | null, tipoNome: string) => {
    const validos = [...files].filter((f) => /\.(pdf|dwg)$/i.test(f.name));
    if (validos.length < files.length) toast.error("Apenas arquivos PDF e DWG são aceitos.");
    setArquivos((p) => [...p, ...validos.map((file) => ({ id: crypto.randomUUID(), file, disciplina, tipoId, tipoNome }))]);
  };
  const remover = (id: string) => setArquivos((p) => p.filter((x) => x.id !== id));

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
        description="Envie os projetos da obra separados por disciplina e tipo de documento. Cada página será lida individualmente e conferida por uma segunda leitura."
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
          {config.map((d) => {
            const daDisc = arquivos.filter((a) => a.disciplina === d.id);
            const aberta = abertas[d.id] ?? false;
            return (
              <div key={d.id} className="surface min-w-0 p-4">
                <button type="button" className="flex w-full items-center gap-3 text-left" onClick={() => setAbertas((p) => ({ ...p, [d.id]: !aberta }))} aria-expanded={aberta}>
                  <p className="font-display min-w-0 flex-1 truncate text-lg font-bold uppercase tracking-wide">{d.nome}</p>
                  <span className="text-xs text-muted-foreground">{daDisc.length} arquivo(s)</span>
                  <ChevronDown className={cn("size-4 transition-transform", aberta && "rotate-180")} />
                </button>
                {aberta && (
                  <div className="mt-3 grid gap-2 md:grid-cols-2">
                    {d.tipos_documento_config.map((t) => (
                      <Campo
                        key={t.id}
                        titulo={t.nome}
                        arquivos={daDisc.filter((a) => a.tipoId === t.id)}
                        onAdd={(f) => adicionar(f, d.id, t.id, t.nome)}
                        onRemove={remover}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
          <div className="surface min-w-0 p-4">
            <p className="font-display text-lg font-bold uppercase tracking-wide">Não sei a disciplina</p>
            <p className="mb-3 text-xs text-muted-foreground">A IA classifica estes arquivos antes da leitura.</p>
            <Campo titulo="Outros documentos" arquivos={arquivos.filter((a) => a.disciplina === OUTROS)} onAdd={(f) => adicionar(f, OUTROS, null, "")} onRemove={remover} />
          </div>
        </Reveal>
      </div>
    </div>
  );
}
