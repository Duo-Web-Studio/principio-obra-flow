import { useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronDown, ChevronRight, FileUp, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SectionTitle } from "@/components/shared/Reveal";
import { disciplinaNome, ORIGEM_INFO } from "@/lib/ia/agentes";
import { comparacaoQuery, enviarRevisaoDocumento, type Documento, type Elemento, type Tarefa } from "@/lib/ia/ia-api";
import { iniciarVersao } from "@/lib/ia/orquestrador.functions";
import { cn } from "@/lib/utils";

const NAO_ID = "Não identificado";
const fmt = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });

/** Fase 7 — árvore Pavimento > Ambiente > Elementos de todas as disciplinas. */
export function ObraIntegrada({ elementos }: { elementos: Elemento[] }) {
  const [busca, setBusca] = useState("");
  const [aberto, setAberto] = useState<Record<string, boolean>>({});
  const arvore = useMemo(() => {
    const base = elementos.filter((e) => e.agente !== "decompositor" && e.status_revisao !== "rejeitado");
    const filhos = new Map<string, number>();
    for (const e of elementos) {
      const o = (e.memoria_calculo as { origem_ref?: string } | null)?.origem_ref;
      if (o) filhos.set(o, (filhos.get(o) ?? 0) + 1);
    }
    const q = busca.toLowerCase().trim();
    const pav = new Map<string, Map<string, Elemento[]>>();
    for (const e of base) {
      if (q && !`${e.nome} ${e.ref} ${e.ambiente_ref ?? e.ambiente}`.toLowerCase().includes(q)) continue;
      const p = e.pavimento_ref ?? (e.pavimento || NAO_ID);
      const a = e.ambiente_ref ?? (e.ambiente || NAO_ID);
      const m = pav.get(p) ?? new Map<string, Elemento[]>();
      m.set(a, [...(m.get(a) ?? []), e]);
      pav.set(p, m);
    }
    return { pav: [...pav.entries()].sort(([a], [b]) => (a === NAO_ID ? 1 : b === NAO_ID ? -1 : a.localeCompare(b, "pt-BR"))), filhos };
  }, [elementos, busca]);
  const integrado = elementos.some((e) => e.pavimento_ref != null);

  return (
    <div className="surface min-w-0 p-5">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <SectionTitle title="Obra integrada" />
        <div className="flex-1" />
        <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar ambiente ou item…" className="h-9 w-full rounded-lg sm:w-64" aria-label="Buscar na obra integrada" />
      </div>
      {!integrado && <p className="mb-3 rounded-xl bg-warning/10 px-3 py-2 text-xs">O integrador ainda não unificou os ambientes; exibindo pavimento e ambiente como lidos em cada disciplina.</p>}
      {arvore.pav.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Nenhum elemento.</p>}
      <div className="grid gap-3">
        {arvore.pav.map(([p, ambs]) => (
          <div key={p} className="min-w-0 rounded-2xl border border-line">
            <p className="border-b border-line bg-concrete/50 px-4 py-2 font-display text-lg font-bold">{p} <span className="text-xs font-normal text-muted-foreground">· {ambs.size} ambientes</span></p>
            <ul className="divide-y divide-line">
              {[...ambs.entries()].map(([a, els]) => {
                const k = `${p}|${a}`;
                const disc = [...new Set(els.map((e) => e.disciplina))];
                return (
                  <li key={k} className="min-w-0">
                    <button type="button" onClick={() => setAberto({ ...aberto, [k]: !aberto[k] })} className="flex w-full min-w-0 items-center gap-2 px-4 py-2 text-left hover:bg-concrete/30">
                      {aberto[k] ? <ChevronDown className="size-4 shrink-0" /> : <ChevronRight className="size-4 shrink-0" />}
                      <span className={cn("min-w-0 flex-1 truncate text-sm font-medium", a === NAO_ID && "text-warning")}>{a}</span>
                      <span className="hidden flex-wrap justify-end gap-1 sm:flex">
                        {disc.map((d) => <span key={d} className="rounded-md bg-concrete px-1.5 py-0.5 text-[11px]">{disciplinaNome(d)}</span>)}
                      </span>
                      <span className="text-xs tabular-nums text-muted-foreground">{els.length}</span>
                    </button>
                    {aberto[k] && (
                      <ul className="grid gap-1 px-4 pb-3 sm:pl-10">
                        {els.map((e) => (
                          <li key={e.id} className="flex min-w-0 flex-wrap items-baseline gap-x-2 text-xs">
                            <span className="rounded bg-primary/10 px-1 text-[10px] font-semibold text-primary">{disciplinaNome(e.disciplina)}</span>
                            <span className="min-w-0 break-words font-medium">{e.ref ? `${e.ref} · ` : ""}{e.nome}</span>
                            {e.quantidade != null && <span className="tabular-nums text-muted-foreground">{fmt(Number(e.quantidade))} {e.unidade}</span>}
                            {arvore.filhos.get(e.ref) ? <span className="text-muted-foreground">· {arvore.filhos.get(e.ref)} serviços/materiais</span> : null}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

type Linha = { nome: string; unidade: string; etapa: string; quantidade: number; elementos: string[]; memoria?: { ref: string; quantidade: number; formula: string }[] };

/** Fase 9 — quantitativos com memória de cálculo. */
export function Quantitativos({ tarefas, elementos, documentos }: { tarefas: Tarefa[]; elementos: Elemento[]; documentos: Documento[] }) {
  const [aba, setAba] = useState<"materiais" | "servicos">("materiais");
  const [aberto, setAberto] = useState<string | null>(null);
  const saida = tarefas.find((t) => t.agente === "quantitativos")?.saida as { materiais?: Linha[]; servicos?: Linha[]; nao_identificados?: { ref: string; nome: string; motivo: string }[] } | undefined;
  const porRef = useMemo(() => new Map(elementos.map((e) => [e.ref, e])), [elementos]);
  const docNome = (id: string | null) => documentos.find((d) => d.id === id)?.nome ?? "documento";
  const linhas = (aba === "materiais" ? saida?.materiais : saida?.servicos) ?? [];
  const faltam = saida?.nao_identificados ?? [];
  if (!saida) return <div className="surface p-8 text-center text-sm text-muted-foreground">O quantificador ainda não terminou.</div>;
  return (
    <div className="grid gap-4">
      <div className="surface min-w-0 p-5">
        <div className="mb-3 flex flex-wrap gap-2">
          <Button size="sm" variant={aba === "materiais" ? "default" : "outline"} className="rounded-lg" onClick={() => setAba("materiais")}>Materiais ({saida.materiais?.length ?? 0})</Button>
          <Button size="sm" variant={aba === "servicos" ? "default" : "outline"} className="rounded-lg" onClick={() => setAba("servicos")}>Serviços ({saida.servicos?.length ?? 0})</Button>
        </div>
        {linhas.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">Nenhum item quantificado.</p> : (
          <ul className="divide-y divide-line rounded-2xl border border-line">
            {linhas.map((l) => {
              const k = `${l.nome}|${l.unidade}`;
              return (
                <li key={k} className="min-w-0">
                  <button type="button" onClick={() => setAberto(aberto === k ? null : k)} className="flex w-full min-w-0 items-center gap-2 px-3 py-2 text-left text-sm hover:bg-concrete/30">
                    {aberto === k ? <ChevronDown className="size-4 shrink-0" /> : <ChevronRight className="size-4 shrink-0" />}
                    <span className="min-w-0 flex-1 truncate font-medium">{l.nome}</span>
                    <span className="hidden text-xs text-muted-foreground sm:inline">{l.etapa}</span>
                    <span className="tabular-nums font-semibold">{fmt(l.quantidade)} {l.unidade}</span>
                  </button>
                  {aberto === k && (
                    <div className="px-3 pb-3 sm:pl-9">
                      <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Memória de cálculo</p>
                      <ul className="grid gap-1.5 text-xs">
                        {(l.memoria ?? []).map((m, i) => {
                          const e = porRef.get(m.ref);
                          const f = e?.modelo_fontes[0];
                          return (
                            <li key={i} className="rounded-lg bg-concrete/40 px-2 py-1.5">
                              <p className="break-words"><b className="tabular-nums">{fmt(m.quantidade)} {l.unidade}</b> · {m.formula || "—"}</p>
                              <p className="break-words text-muted-foreground">
                                {m.ref}{e ? ` · ${ORIGEM_INFO[e.origem_info] ?? e.origem_info}` : ""}
                                {(e?.memoria_calculo as { medidas?: string; descontos?: string; perda?: number } | null)?.medidas ? ` · medidas: ${(e!.memoria_calculo as { medidas: string }).medidas}` : ""}
                                {(e?.memoria_calculo as { descontos?: string } | null)?.descontos ? ` · descontos: ${(e!.memoria_calculo as { descontos: string }).descontos}` : ""}
                                {f ? ` · ${docNome(f.documento_id)}${f.pagina ? `, pág. ${f.pagina}` : ""}` : ""}
                              </p>
                            </li>
                          );
                        })}
                        {l.elementos.length > (l.memoria?.length ?? 0) && <li className="text-muted-foreground">… e mais {l.elementos.length - (l.memoria?.length ?? 0)} parcelas.</li>}
                      </ul>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {faltam.length > 0 && (
        <div className="surface min-w-0 p-5">
          <SectionTitle title={`Quantidades não identificadas (${faltam.length})`} />
          <p className="mb-2 text-xs text-muted-foreground">Faltam medidas no projeto. Nenhum valor foi inventado; informe pela correção do item ou envie o detalhe que falta.</p>
          <ul className="max-h-72 space-y-1 overflow-y-auto text-xs">
            {faltam.map((x, i) => <li key={i} className="break-words"><b>{x.ref}</b> {x.nome} — <span className="text-muted-foreground">{x.motivo}</span></li>)}
          </ul>
        </div>
      )}
    </div>
  );
}

type Diff = { versao_base: number; versao_nova: number; adicionados: D[]; removidos: D[]; alterados: D[] };
type D = { chave: string; ref: string; nome: string; disciplina: string; etapa: string; antes?: string; depois?: string };
type Impactos = { etapas: string[]; materiais: Q[]; servicos: Q[] };
type Q = { nome: string; unidade: string; etapa: string; antes: number; depois: number };

/** Fase 12 — diferenças entre revisões e impactos propagados. */
export function CompararVersoes({ versaoId, numero }: { versaoId: string; numero: number }) {
  const { data, isLoading } = useQuery(comparacaoQuery(versaoId));
  if (numero <= 1) return <div className="surface p-8 text-center text-sm text-muted-foreground">Primeira versão — envie uma nova revisão de documento (aba Documentos) para comparar.</div>;
  if (isLoading) return <div className="p-8 text-center"><Loader2 className="mx-auto size-5 animate-spin" /></div>;
  if (!data) return <div className="surface p-8 text-center text-sm text-muted-foreground">A comparação aparece quando o comparador de revisões terminar.</div>;
  const diff = data.diff as unknown as Diff;
  const imp = data.impactos as unknown as Impactos;
  const QLista = ({ t, l }: { t: string; l: Q[] }) => (
    <div className="surface min-w-0 p-5">
      <SectionTitle title={`${t} impactados (${l.length})`} />
      <ul className="max-h-80 divide-y divide-line overflow-y-auto text-sm">
        {l.map((q, i) => (
          <li key={i} className="flex min-w-0 gap-2 py-1.5">
            <span className="min-w-0 flex-1 truncate">{q.nome}</span>
            <span className="tabular-nums text-muted-foreground">{fmt(q.antes)} → </span>
            <span className={cn("tabular-nums font-semibold", q.depois > q.antes ? "text-success" : "text-destructive")}>{fmt(q.depois)} {q.unidade}</span>
          </li>
        ))}
        {l.length === 0 && <li className="py-2 text-muted-foreground">Sem alterações.</li>}
      </ul>
    </div>
  );
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="surface min-w-0 p-5 lg:col-span-2">
        <SectionTitle title={`Revisão V${diff.versao_base} × V${diff.versao_nova}`} />
        <p className="text-sm"><b className="text-success">{diff.adicionados.length}</b> adicionados · <b className="text-destructive">{diff.removidos.length}</b> removidos · <b>{diff.alterados.length}</b> alterados</p>
        {imp.etapas.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            <span className="text-xs text-muted-foreground">Etapas afetadas:</span>
            {imp.etapas.map((e) => <span key={e} className="rounded-md bg-warning/15 px-2 py-0.5 text-xs font-medium">{e}</span>)}
          </div>
        )}
        <ul className="mt-3 max-h-96 space-y-1 overflow-y-auto text-xs">
          {diff.alterados.map((e) => (
            <li key={e.chave} className="break-words rounded-lg bg-concrete/40 px-2 py-1">
              <b>~ [{disciplinaNome(e.disciplina)}] {e.ref} {e.nome}</b>
              <p className="text-destructive">antes: {e.antes}</p>
              <p className="text-success">depois: {e.depois}</p>
            </li>
          ))}
          {diff.adicionados.map((e) => <li key={e.chave} className="break-words text-success">+ [{disciplinaNome(e.disciplina)}] {e.ref} {e.nome}</li>)}
          {diff.removidos.map((e) => <li key={e.chave} className="break-words text-destructive">− [{disciplinaNome(e.disciplina)}] {e.ref} {e.nome}</li>)}
        </ul>
      </div>
      <QLista t="Materiais" l={imp.materiais} />
      <QLista t="Serviços" l={imp.servicos} />
    </div>
  );
}

/** Envia nova revisão (R01, R02…) de um PDF e cria nova versão reprocessando só o necessário. */
export function NovaRevisaoButton({ analiseId, documento, disabled, onDone }: { analiseId: string; documento: Documento; disabled?: boolean; onDone: () => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const iniciar = useServerFn(iniciarVersao);
  const qc = useQueryClient();
  const [msg, setMsg] = useState<string | null>(null);
  const enviar = async (file: File) => {
    try {
      setMsg("Preparando…");
      await enviarRevisaoDocumento(analiseId, documento.id, file, setMsg);
      await iniciar({ data: { analiseId, reprocessar: ["leitura"], documentoId: documento.id, motivo: `Nova revisão: ${file.name}` } });
      await qc.invalidateQueries({ queryKey: ["ia"] });
      toast.success("Revisão enviada. Só o documento alterado será lido de novo.");
      onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao enviar revisão");
    } finally {
      setMsg(null);
    }
  };
  if (documento.formato !== "pdf") return null;
  return (
    <>
      <input ref={ref} type="file" accept="application/pdf,.pdf" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void enviar(f); }} />
      <Button size="sm" variant="ghost" disabled={disabled || !!msg} onClick={() => ref.current?.click()} title={msg ?? "Enviar nova revisão deste PDF"}>
        {msg ? <Loader2 className="mr-1 size-3.5 animate-spin" /> : <FileUp className="mr-1 size-3.5" />} {msg ? "Enviando" : "Nova revisão"}
      </Button>
    </>
  );
}
