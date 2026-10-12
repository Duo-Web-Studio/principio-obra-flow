import { useRef, useState } from "react";
import { ChevronDown, FileText, Pencil, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export type ArquivoLocal = { id: string; file: File; disciplina: string; nomeExibicao: string; descricao: string };
export const OUTROS = "nao_classificado";
type Disc = { id: string; nome: string };

function ItemArquivo({ a, disciplinas, onChange, onRemove }: { a: ArquivoLocal; disciplinas: Disc[]; onChange: (p: Partial<ArquivoLocal>) => void; onRemove: () => void }) {
  const [editando, setEditando] = useState(false);
  return (
    <li className="rounded-lg bg-concrete/50 px-2 py-1.5 text-xs">
      <div className="flex items-center gap-2">
        <FileText className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 truncate" title={a.file.name}>{a.nomeExibicao || a.file.name}</span>
        <span className="shrink-0 text-muted-foreground">{(a.file.size / 1024 / 1024).toFixed(1)} MB</span>
        <button type="button" aria-label={`Editar ${a.file.name}`} onClick={() => setEditando((v) => !v)} className="rounded p-0.5 hover:bg-line"><Pencil className="size-3.5" /></button>
        <button type="button" aria-label={`Remover ${a.file.name}`} onClick={onRemove} className="rounded p-0.5 hover:bg-line"><X className="size-3.5" /></button>
      </div>
      {a.descricao && !editando && <p className="mt-0.5 truncate pl-5 text-muted-foreground">{a.descricao}</p>}
      {editando && (
        <div className="mt-2 grid gap-2 pl-5">
          <Input value={a.nomeExibicao} placeholder={a.file.name} onChange={(e) => onChange({ nomeExibicao: e.target.value })} className="h-8 rounded-lg text-xs" aria-label="Nome exibido" />
          <Input value={a.descricao} placeholder="Descrição (opcional)" onChange={(e) => onChange({ descricao: e.target.value })} className="h-8 rounded-lg text-xs" aria-label="Descrição" />
          <Select value={a.disciplina} onValueChange={(v) => onChange({ disciplina: v })}>
            <SelectTrigger className="h-8 rounded-lg text-xs" aria-label="Mover para disciplina"><SelectValue /></SelectTrigger>
            <SelectContent className="rounded-xl">
              {disciplinas.map((d) => <SelectItem key={d.id} value={d.id} className="rounded-lg text-xs">{d.nome}</SelectItem>)}
              <SelectItem value={OUTROS} className="rounded-lg text-xs">Não sei a disciplina</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-[11px] text-muted-foreground">Arquivo original: {a.file.name}</p>
        </div>
      )}
    </li>
  );
}

function AreaDisciplina({ titulo, ajuda, disciplina, disciplinas, arquivos, setArquivos, abertaInicial }: {
  titulo: string; ajuda?: string; disciplina: string; disciplinas: Disc[]; arquivos: ArquivoLocal[]; setArquivos: React.Dispatch<React.SetStateAction<ArquivoLocal[]>>; abertaInicial?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [aberta, setAberta] = useState(!!abertaInicial);
  const meus = arquivos.filter((a) => a.disciplina === disciplina);
  const adicionar = (files: FileList) => {
    const validos = [...files].filter((f) => /\.(pdf|dwg)$/i.test(f.name));
    if (validos.length < files.length) toast.error("Apenas arquivos PDF e DWG são aceitos.");
    setArquivos((p) => [...p, ...validos.map((file) => ({ id: crypto.randomUUID(), file, disciplina, nomeExibicao: "", descricao: "" }))]);
    setAberta(true);
  };
  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); adicionar(e.dataTransfer.files); }}
      className={cn("surface min-w-0 p-4 transition-colors", drag && "border-primary bg-primary/5")}
    >
      <div className="flex items-center gap-3">
        <button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => setAberta(!aberta)} aria-expanded={aberta}>
          <p className="font-display min-w-0 flex-1 truncate text-lg font-bold uppercase tracking-wide">{titulo}</p>
          <span className="text-xs text-muted-foreground">{meus.length} arquivo(s)</span>
          <ChevronDown className={cn("size-4 transition-transform", aberta && "rotate-180")} />
        </button>
        <Button type="button" size="sm" variant="outline" className="h-8 rounded-lg px-2 text-xs" onClick={() => input.current?.click()}>
          <Plus className="mr-1 size-3.5" /> Adicionar arquivos
        </Button>
      </div>
      {ajuda && <p className="mt-1 text-xs text-muted-foreground">{ajuda}</p>}
      <input ref={input} type="file" multiple accept=".pdf,.dwg" className="hidden" onChange={(e) => { if (e.target.files) adicionar(e.target.files); e.target.value = ""; }} />
      {aberta && (meus.length ? (
        <ul className="mt-3 space-y-1">
          {meus.map((a) => (
            <ItemArquivo key={a.id} a={a} disciplinas={disciplinas}
              onChange={(p) => setArquivos((l) => l.map((x) => (x.id === a.id ? { ...x, ...p } : x)))}
              onRemove={() => setArquivos((l) => l.filter((x) => x.id !== a.id))} />
          ))}
        </ul>
      ) : (
        <p className="mt-3 rounded-xl border border-dashed border-line p-4 text-center text-xs text-muted-foreground">Arraste os arquivos aqui, com qualquer nome e organização. A IA identifica o conteúdo de cada um.</p>
      ))}
    </div>
  );
}

/** Uma área livre de envio por disciplina principal — sem subdivisões obrigatórias. */
export function UploadDisciplinas({ disciplinas, arquivos, setArquivos }: { disciplinas: Disc[]; arquivos: ArquivoLocal[]; setArquivos: React.Dispatch<React.SetStateAction<ArquivoLocal[]>> }) {
  return (
    <div className="grid gap-3">
      {disciplinas.map((d, i) => (
        <AreaDisciplina key={d.id} titulo={d.nome} disciplina={d.id} disciplinas={disciplinas} arquivos={arquivos} setArquivos={setArquivos} abertaInicial={i === 0} />
      ))}
      <AreaDisciplina titulo="Não sei a disciplina" ajuda="A IA classifica estes arquivos pelo conteúdo antes da leitura." disciplina={OUTROS} disciplinas={disciplinas} arquivos={arquivos} setArquivos={setArquivos} abertaInicial />
    </div>
  );
}
