import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, ArrowLeft, Check, CheckCircle2, CircleDashed, ExternalLink, Loader2, Pencil, RefreshCw, Send, X, XCircle } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { SectionTitle } from "@/components/shared/Reveal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ConfidenceBadge } from "@/components/analise/ConfidenceBadge";
import { AGENTES, agenteById, disciplinaNome, type AgenteId } from "@/lib/ia/agentes";
import {
  analiseQuery, aprovarConfiaveis, enviarParaObra, responderPendencia, revisarElemento, tentarNovamente, urlDocumento, versaoQuery,
  type Documento, type Elemento, type Pendencia, type Tarefa,
} from "@/lib/ia/ia-api";
import { executarPasso, iniciarVersao } from "@/lib/ia/orquestrador.functions";
import { fmtDate } from "@/lib/obras-api";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/analise-ia/projeto/$id")({
  head: () => ({
    meta: [
      { title: "Análise multiagente — Princípio Gestão de Obras" },
      { name: "description", content: "Agentes, modelo da obra, pendências, versões e envio do resultado aprovado para a obra." },
      { property: "og:title", content: "Análise multiagente — Princípio" },
      { property: "og:description", content: "Resultado da análise de projetos por IA com rastreabilidade e aprovação humana." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

const STATUS_ANALISE: Record<string, string> = { rascunho: "Rascunho", processando: "Processando", revisao: "Em revisão", erro: "Com erro", enviada: "Enviada à obra" };

function Page() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ ...analiseQuery(id), refetchInterval: (q) => (q.state.data?.analise.status === "processando" ? 4000 : false) });
  const [versaoSel, setVersaoSel] = useState<string | null>(null);
  const versao = data?.versoes.find((v) => v.id === versaoSel) ?? data?.versoes[0];
  const processando = versao?.status === "processando";
  const { data: vd } = useQuery({ ...versaoQuery(versao?.id ?? ""), enabled: !!versao, refetchInterval: processando ? 3000 : false });
  const anterior = data?.versoes.find((v) => v.numero === (versao?.numero ?? 0) - 1);
  const { data: vdAnt } = useQuery({ ...versaoQuery(anterior?.id ?? ""), enabled: !!anterior });

  useOrquestrador(versao?.id, processando, () => qc.invalidateQueries({ queryKey: ["ia"] }));

  if (isLoading || !data) return <div className="p-10 text-center text-muted-foreground"><Loader2 className="mx-auto size-6 animate-spin" /></div>;
  const { analise, documentos, versoes } = data;
  const limite = analise.limite_confianca;

  return (
    <div>
      <PageHeader
        eyebrow={`${analise.obras?.nome ?? "Obra"} · ${STATUS_ANALISE[analise.status] ?? analise.status}`}
        title={analise.nome || "Análise de projetos"}
        description="Análise multiagente: cada agente especialista contribui para o modelo central da obra, com origem e confiança de cada item."
        actions={
          <div className="flex flex-wrap gap-2">
            {versoes.length > 1 && (
              <Select value={versao?.id ?? ""} onValueChange={setVersaoSel}>
                <SelectTrigger className="h-10 w-40 rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent className="rounded-xl">
                  {versoes.map((v) => <SelectItem key={v.id} value={v.id}>Versão {v.numero}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
            <Button asChild variant="ghost" className="rounded-xl"><Link to="/analise-ia"><ArrowLeft className="mr-2 size-4" /> Voltar</Link></Button>
          </div>
        }
      />

      {versao && vd && (
        <>
          <Resumo versao={versao} vd={vd} limite={limite} />
          <Tabs defaultValue="agentes" className="mt-5">
            <div className="w-full max-w-full overflow-x-auto pb-1">
              <TabsList className="rounded-xl">
                <TabsTrigger value="agentes">Agentes</TabsTrigger>
                <TabsTrigger value="modelo">Modelo da obra ({vd.elementos.length})</TabsTrigger>
                <TabsTrigger value="pendencias">Pendências ({vd.pendencias.filter((p) => !p.resolvida).length})</TabsTrigger>
                <TabsTrigger value="documentos">Documentos ({documentos.length})</TabsTrigger>
                <TabsTrigger value="versoes">Versões</TabsTrigger>
                <TabsTrigger value="enviar">Enviar para a obra</TabsTrigger>
              </TabsList>
            </div>
            <TabsContent value="agentes" className="mt-4"><Agentes tarefas={vd.tarefas} analiseId={id} processando={processando} onRetry={() => qc.invalidateQueries({ queryKey: ["ia"] })} versaoId={versao.id} /></TabsContent>
            <TabsContent value="modelo" className="mt-4"><Modelo elementos={vd.elementos} documentos={documentos} limite={limite} versaoId={versao.id} /></TabsContent>
            <TabsContent value="pendencias" className="mt-4"><Pendencias pendencias={vd.pendencias} /></TabsContent>
            <TabsContent value="documentos" className="mt-4"><Documentos documentos={documentos} /></TabsContent>
            <TabsContent value="versoes" className="mt-4"><Versoes versoes={versoes} atual={vd.elementos} anterior={vdAnt?.elementos} numero={versao.numero} /></TabsContent>
            <TabsContent value="enviar" className="mt-4">
              <Enviar analiseId={id} obraId={analise.obra_id} enviadaEm={analise.enviada_obra_em} tarefas={vd.tarefas} elementos={vd.elementos} limite={limite} pronta={versao.status === "revisao" && versao.id === versoes[0]?.id} />
            </TabsContent>
          </Tabs>
        </>
      )}
      <p className="mt-5 text-xs text-muted-foreground">Análise gerada por IA. Recomenda-se validação técnica antes da utilização em orçamento ou execução.</p>
    </div>
  );
}

/** Dispara o orquestrador em passos enquanto a versão estiver processando. */
function useOrquestrador(versaoId: string | undefined, ativo: boolean, onPasso: () => void) {
  const passo = useServerFn(executarPasso);
  const rodando = useRef(false);
  const cb = useRef(onPasso);
  cb.current = onPasso;
  useEffect(() => {
    if (!versaoId || !ativo || rodando.current) return;
    rodando.current = true;
    let cancelado = false;
    (async () => {
      try {
        while (!cancelado) {
          const r = await passo({ data: { versaoId } });
          cb.current();
          if (r.fim || r.parado) break;
        }
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Falha no processamento");
      } finally {
        rodando.current = false;
        cb.current();
      }
    })();
    return () => { cancelado = true; };
  }, [versaoId, ativo, passo]);
}

function Resumo({ versao, vd, limite }: { versao: { numero: number; confianca: number | null; status: string }; vd: { tarefas: Tarefa[]; elementos: Elemento[]; pendencias: Pendencia[] }; limite: number }) {
  const feitas = vd.tarefas.filter((t) => t.status === "concluido" || t.status === "ignorado").length;
  const revisar = vd.elementos.filter((e) => e.status_revisao === "pendente" && e.confianca < limite).length;
  const cards = [
    { l: "Versão", v: String(versao.numero) },
    { l: "Agentes concluídos", v: `${feitas}/${vd.tarefas.length}` },
    { l: "Elementos", v: String(vd.elementos.filter((e) => e.categoria === "elemento").length) },
    { l: "Materiais", v: String(vd.elementos.filter((e) => e.categoria === "material").length) },
    { l: "Serviços", v: String(vd.elementos.filter((e) => e.categoria === "servico").length) },
    { l: "Exigem revisão", v: String(revisar) },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-7">
      {cards.map((c) => (
        <div key={c.l} className="surface min-w-0 p-4">
          <p className="font-display text-2xl font-bold tabular-nums">{c.v}</p>
          <p className="text-xs text-muted-foreground">{c.l}</p>
        </div>
      ))}
      <div className="surface col-span-2 min-w-0 p-4 md:col-span-1">
        {versao.confianca != null ? <ConfidenceBadge value={versao.confianca} /> : <span className="text-sm text-muted-foreground">—</span>}
        <p className="mt-1 text-xs text-muted-foreground">Confiança geral</p>
      </div>
    </div>
  );
}

function StatusIcon({ s }: { s: string }) {
  if (s === "concluido") return <CheckCircle2 className="size-4 text-success" />;
  if (s === "ignorado") return <CircleDashed className="size-4 text-muted-foreground" />;
  if (s === "executando") return <Loader2 className="size-4 animate-spin text-primary" />;
  if (s === "erro") return <XCircle className="size-4 text-destructive" />;
  return <CircleDashed className="size-4 text-muted-foreground/60" />;
}
const STATUS_TAREFA: Record<string, string> = { pendente: "Aguardando", executando: "Trabalhando", concluido: "Concluído", ignorado: "Sem documentos", erro: "Erro" };

function duracao(t: Tarefa) {
  if (!t.iniciado_em || !t.finalizado_em) return "";
  const s = Math.round((Date.parse(t.finalizado_em) - Date.parse(t.iniciado_em)) / 1000);
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}min ${s % 60}s`;
}

function Agentes({ tarefas, analiseId, versaoId, processando, onRetry }: { tarefas: Tarefa[]; analiseId: string; versaoId: string; processando: boolean; onRetry: () => void }) {
  const navigate = useNavigate();
  const iniciar = useServerFn(iniciarVersao);
  const passo = useServerFn(executarPasso);
  const [busy, setBusy] = useState(false);
  const porId = new Map(tarefas.map((t) => [t.agente, t]));

  const reprocessar = async (agente: AgenteId) => {
    setBusy(true);
    try {
      await iniciar({ data: { analiseId, reprocessar: [agente], motivo: `Reprocessar ${agenteById(agente)?.nome}` } });
      onRetry();
      toast.success("Nova versão criada. Só os agentes afetados serão refeitos.");
      navigate({ to: "/analise-ia/projeto/$id", params: { id: analiseId } });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="surface p-5">
      <SectionTitle title="Orquestrador e agentes" />
      <div className="grid gap-2 md:grid-cols-2">
        {AGENTES.map((a) => {
          const t = porId.get(a.id);
          const s = t?.status ?? "pendente";
          return (
            <div key={a.id} className={cn("min-w-0 rounded-xl border border-line p-3", s === "executando" && "border-primary/40 bg-primary/5", s === "erro" && "border-destructive/40")}>
              <div className="flex items-center gap-2">
                <StatusIcon s={s} />
                <p className="min-w-0 flex-1 truncate text-sm font-semibold">{a.nome}</p>
                <span className="text-xs text-muted-foreground">{STATUS_TAREFA[s]} {t && duracao(t)}</span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{a.descricao}</p>
              {a.dependsOn.length > 0 && <p className="mt-1 text-[11px] text-muted-foreground/80">Depende de: {a.dependsOn.map((d) => agenteById(d)?.nome).join(", ")}</p>}
              {t?.erro && <p className="mt-1 break-words text-xs text-destructive">{t.erro}</p>}
              <div className="mt-2 flex gap-2">
                {s === "erro" && t && (
                  <Button size="sm" variant="outline" className="h-7 rounded-lg text-xs" onClick={async () => { await tentarNovamente(t.id); onRetry(); await passo({ data: { versaoId } }).catch(() => undefined); onRetry(); }}>
                    <RefreshCw className="mr-1 size-3" /> Tentar novamente
                  </Button>
                )}
                {!processando && (s === "concluido" || s === "ignorado") && (
                  <Button size="sm" variant="ghost" className="h-7 rounded-lg text-xs" disabled={busy} onClick={() => reprocessar(a.id)}>
                    <RefreshCw className="mr-1 size-3" /> Reprocessar
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const CATEGORIAS: Record<string, string> = { elemento: "Elemento", material: "Material", servico: "Serviço" };

function Modelo({ elementos, documentos, limite, versaoId }: { elementos: Elemento[]; documentos: Documento[]; limite: number; versaoId: string }) {
  const qc = useQueryClient();
  const [cat, setCat] = useState("todos");
  const [filtro, setFiltro] = useState("todos");
  const [edit, setEdit] = useState<Elemento | null>(null);
  const docNome = (id: string | null) => documentos.find((d) => d.id === id)?.nome ?? "—";
  const lista = elementos.filter((e) => (cat === "todos" || e.categoria === cat) && (filtro === "todos" || (filtro === "revisar" ? e.status_revisao === "pendente" && e.confianca < limite : e.status_revisao === filtro)));
  const refresh = () => qc.invalidateQueries({ queryKey: ["ia", "versao", versaoId] });
  const acao = async (e: Elemento, a: "aprovado" | "rejeitado") => { await revisarElemento(e, a); refresh(); };

  return (
    <div className="surface p-5">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Select value={cat} onValueChange={setCat}>
          <SelectTrigger className="h-9 w-36 rounded-lg"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="todos">Todas categorias</SelectItem>{Object.entries(CATEGORIAS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={filtro} onValueChange={setFiltro}>
          <SelectTrigger className="h-9 w-40 rounded-lg"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos status</SelectItem>
            <SelectItem value="revisar">Exigem revisão</SelectItem>
            <SelectItem value="pendente">Pendentes</SelectItem>
            <SelectItem value="aprovado">Aprovados</SelectItem>
            <SelectItem value="corrigido">Corrigidos</SelectItem>
            <SelectItem value="rejeitado">Rejeitados</SelectItem>
          </SelectContent>
        </Select>
        <div className="flex-1" />
        <Button size="sm" variant="outline" className="rounded-lg" onClick={async () => { await aprovarConfiaveis(versaoId, limite); refresh(); toast.success(`Itens com confiança ≥ ${limite}% aprovados.`); }}>
          <Check className="mr-1 size-4" /> Aprovar confiáveis (≥ {limite}%)
        </Button>
      </div>
      {lista.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Nenhum item.</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line">
          <table className="w-full min-w-[900px] text-sm">
            <thead>
              <tr className="bg-concrete/70 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <th className="px-3 py-2">Item</th><th className="px-3 py-2">Local</th><th className="px-3 py-2">Etapa</th><th className="px-3 py-2 text-right">Qtd.</th>
                <th className="px-3 py-2">Origem</th><th className="px-3 py-2">Confiança</th><th className="px-3 py-2 text-right">Revisão</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {lista.map((e) => {
                const f = e.modelo_fontes[0];
                const bloqueado = e.status_revisao === "pendente" && e.confianca < limite;
                return (
                  <tr key={e.id} className={cn("bg-card", e.status_revisao === "rejeitado" && "opacity-50")}>
                    <td className="px-3 py-2">
                      <p className="font-medium">{e.nome}</p>
                      <p className="text-xs text-muted-foreground">{CATEGORIAS[e.categoria]} · {agenteById(e.agente)?.nome}{e.tipo ? ` · ${e.tipo}` : ""}</p>
                    </td>
                    <td className="px-3 py-2 text-xs text-muted-foreground">{[e.pavimento, e.ambiente].filter(Boolean).join(" · ") || "—"}</td>
                    <td className="px-3 py-2 text-xs">{e.etapa || "—"}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{e.quantidade != null ? `${Number(e.quantidade).toLocaleString("pt-BR")} ${e.unidade}` : "—"}</td>
                    <td className="max-w-[220px] px-3 py-2 text-xs" title={f?.trecho ?? ""}>
                      {f ? <><p className="truncate">{docNome(f.documento_id)}</p><p className="text-muted-foreground">{f.pagina ? `pág. ${f.pagina}` : ""}</p></> : <span className="text-destructive">Sem origem</span>}
                    </td>
                    <td className="px-3 py-2"><ConfidenceBadge value={e.confianca} compact />{bloqueado && <p className="mt-0.5 text-[11px] text-destructive">Revisar</p>}</td>
                    <td className="px-3 py-2">
                      <div className="flex justify-end gap-1">
                        {e.status_revisao !== "pendente" && <span className="mr-1 self-center text-xs capitalize text-muted-foreground">{e.status_revisao}</span>}
                        <Button size="icon" variant="ghost" className="size-7" aria-label="Aprovar" onClick={() => acao(e, "aprovado")}><Check className="size-4 text-success" /></Button>
                        <Button size="icon" variant="ghost" className="size-7" aria-label="Corrigir" onClick={() => setEdit(e)}><Pencil className="size-3.5" /></Button>
                        <Button size="icon" variant="ghost" className="size-7" aria-label="Rejeitar" onClick={() => acao(e, "rejeitado")}><X className="size-4 text-destructive" /></Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {edit && <Corrigir el={edit} onClose={() => setEdit(null)} onSaved={refresh} />}
    </div>
  );
}

function Corrigir({ el, onClose, onSaved }: { el: Elemento; onClose: () => void; onSaved: () => void }) {
  const [nome, setNome] = useState(el.nome);
  const [qtd, setQtd] = useState(el.quantidade != null ? String(el.quantidade) : "");
  const [un, setUn] = useState(el.unidade);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="rounded-2xl">
        <DialogHeader><DialogTitle>Corrigir item</DialogTitle></DialogHeader>
        <div className="grid gap-3">
          <Input value={nome} onChange={(e) => setNome(e.target.value)} className="rounded-xl" aria-label="Nome" />
          <div className="grid grid-cols-2 gap-3">
            <Input value={qtd} onChange={(e) => setQtd(e.target.value)} inputMode="decimal" placeholder="Quantidade" className="rounded-xl" />
            <Input value={un} onChange={(e) => setUn(e.target.value)} placeholder="Unidade" className="rounded-xl" />
          </div>
          {el.modelo_fontes[0]?.trecho && <p className="rounded-xl bg-concrete/50 p-3 text-xs text-muted-foreground">Origem: “{el.modelo_fontes[0].trecho}”</p>}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={async () => { await revisarElemento(el, "corrigido", { nome, unidade: un, quantidade: qtd ? Number(qtd.replace(",", ".")) : null }); onSaved(); onClose(); }}>Salvar correção</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Pendencias({ pendencias }: { pendencias: Pendencia[] }) {
  const qc = useQueryClient();
  const [resp, setResp] = useState<Record<string, string>>({});
  if (!pendencias.length) return <div className="surface p-8 text-center text-sm text-muted-foreground">Nenhuma pendência.</div>;
  return (
    <div className="grid gap-3">
      {pendencias.map((p) => (
        <div key={p.id} className={cn("surface min-w-0 p-4", p.resolvida && "opacity-60")}>
          <div className="flex items-start gap-2">
            <AlertTriangle className={cn("mt-0.5 size-4 shrink-0", p.severidade === "alta" ? "text-destructive" : "text-warning")} />
            <div className="min-w-0 flex-1">
              <p className="break-words text-sm font-semibold">{p.titulo}</p>
              <p className="break-words text-xs text-muted-foreground">{p.descricao}</p>
              <p className="mt-1 text-[11px] text-muted-foreground/80">{p.tipo === "pergunta" ? "Pergunta" : "Inconsistência"} · severidade {p.severidade} · {agenteById(p.agente)?.nome}</p>
              {p.resolvida ? (
                <p className="mt-2 text-xs"><b>Resposta:</b> {p.resposta}</p>
              ) : (
                <div className="mt-2 flex gap-2">
                  <Input value={resp[p.id] ?? ""} onChange={(e) => setResp({ ...resp, [p.id]: e.target.value })} placeholder="Responder ou registrar a decisão…" className="h-9 rounded-lg" />
                  <Button size="sm" className="rounded-lg" disabled={!resp[p.id]} onClick={async () => { await responderPendencia(p.id, resp[p.id]!); qc.invalidateQueries({ queryKey: ["ia", "versao"] }); }}>Resolver</Button>
                </div>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function Documentos({ documentos }: { documentos: Documento[] }) {
  const abrir = async (d: Documento) => {
    try { window.open(await urlDocumento(d.caminho), "_blank", "noopener"); } catch (e) { toast.error(e instanceof Error ? e.message : "Erro ao abrir"); }
  };
  return (
    <div className="surface overflow-x-auto p-5">
      <table className="w-full min-w-[640px] text-sm">
        <thead><tr className="text-left text-xs uppercase tracking-wider text-muted-foreground"><th className="py-2">Arquivo</th><th>Disciplina</th><th>Tipo</th><th>Páginas</th><th /></tr></thead>
        <tbody className="divide-y divide-line">
          {documentos.map((d) => (
            <tr key={d.id}>
              <td className="py-2 font-medium">{d.nome}{d.formato === "dwg" && <span className={cn("ml-2 text-xs", d.pdf_equivalente_id ? "text-muted-foreground" : "text-destructive")}>{d.pdf_equivalente_id ? "(lido pelo PDF)" : "(sem PDF equivalente)"}</span>}</td>
              <td>{d.formato === "dwg" ? "—" : disciplinaNome(d.disciplina)}</td>
              <td className="capitalize">{d.tipo || "—"}</td>
              <td className="tabular-nums">{d.paginas || "—"}</td>
              <td className="text-right"><Button size="sm" variant="ghost" onClick={() => abrir(d)}><ExternalLink className="mr-1 size-3.5" /> Abrir</Button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Versoes({ versoes, atual, anterior, numero }: { versoes: { id: string; numero: number; motivo: string; created_at: string; confianca: number | null; status: string }[]; atual: Elemento[]; anterior: Elemento[] | undefined; numero: number }) {
  const diff = useMemo(() => {
    if (!anterior) return null;
    const k = (e: Elemento) => `${e.categoria}|${e.nome.toLowerCase()}|${e.pavimento}|${e.ambiente}`;
    const a = new Map(anterior.map((e) => [k(e), e]));
    const b = new Map(atual.map((e) => [k(e), e]));
    return {
      adicionados: [...b.keys()].filter((x) => !a.has(x)).map((x) => b.get(x)!),
      removidos: [...a.keys()].filter((x) => !b.has(x)).map((x) => a.get(x)!),
      alterados: [...b.keys()].filter((x) => a.has(x) && Number(a.get(x)!.quantidade ?? 0) !== Number(b.get(x)!.quantidade ?? 0)).map((x) => ({ de: a.get(x)!, para: b.get(x)! })),
    };
  }, [atual, anterior]);
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="surface p-5">
        <SectionTitle title="Histórico de versões" />
        <ul className="divide-y divide-line">
          {versoes.map((v) => (
            <li key={v.id} className="flex items-center gap-3 py-2 text-sm">
              <span className="font-display text-lg font-bold">V{v.numero}</span>
              <div className="min-w-0 flex-1"><p className="truncate">{v.motivo}</p><p className="text-xs text-muted-foreground">{new Date(v.created_at).toLocaleString("pt-BR")} · {STATUS_ANALISE[v.status] ?? v.status}</p></div>
              {v.confianca != null && <ConfidenceBadge value={v.confianca} compact />}
            </li>
          ))}
        </ul>
      </div>
      <div className="surface p-5">
        <SectionTitle title={diff ? `Mudanças da V${numero - 1} para a V${numero}` : "Comparação"} />
        {!diff ? <p className="text-sm text-muted-foreground">Primeira versão — nada para comparar ainda.</p> : (
          <div className="grid gap-3 text-sm">
            <p><b className="text-success">{diff.adicionados.length}</b> adicionados · <b className="text-destructive">{diff.removidos.length}</b> removidos · <b>{diff.alterados.length}</b> com quantidade alterada</p>
            <ul className="max-h-80 space-y-1 overflow-y-auto text-xs">
              {diff.alterados.map(({ de, para }) => <li key={para.id}>~ {para.nome}: {String(de.quantidade ?? "—")} → {String(para.quantidade ?? "—")} {para.unidade}</li>)}
              {diff.adicionados.map((e) => <li key={e.id} className="text-success">+ {e.nome}</li>)}
              {diff.removidos.map((e) => <li key={e.id} className="text-destructive">− {e.nome}</li>)}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

type CronoEtapa = { nome: string; inicio: string; fim: string; servicos: { nome: string; inicio: string; fim: string; quantidade: string }[] };
type MatPrev = { nome: string; unidade: string; etapa: string; quantidade_prevista: number; elementos: string[] };
type Compra = { nome: string; unidade: string; quantidade: number; comprar_ate: string | null };

function Enviar({ analiseId, obraId, enviadaEm, tarefas, elementos, limite, pronta }: { analiseId: string; obraId: string; enviadaEm: string | null; tarefas: Tarefa[]; elementos: Elemento[]; limite: number; pronta: boolean }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const saida = (a: string) => tarefas.find((t) => t.agente === a)?.saida as Record<string, unknown> | undefined;
  const crono = (saida("cronograma")?.["etapas"] as CronoEtapa[] | undefined) ?? [];
  const rejeitados = new Set(elementos.filter((e) => e.status_revisao === "rejeitado").map((e) => e.id));
  const materiais = ((saida("previsao_materiais")?.["materiais"] as MatPrev[] | undefined) ?? []).filter((m) => !m.elementos.every((id) => rejeitados.has(id)));
  const compras = (saida("compras")?.["itens"] as Compra[] | undefined) ?? [];
  const bloqueados = elementos.filter((e) => e.status_revisao === "pendente" && e.confianca < limite).length;

  const enviar = async () => {
    setBusy(true);
    try {
      await enviarParaObra(analiseId, obraId, crono, materiais);
      await qc.invalidateQueries();
      toast.success("Etapas, serviços e materiais previstos enviados para a obra.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao enviar");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="surface p-5 lg:col-span-2">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Enviar para a obra</p>
            <p className="text-sm text-muted-foreground">Cria as etapas e serviços (o cronograma é calculado a partir deles) e salva a lista de materiais previstos. Reenviar substitui o que veio desta análise.</p>
            {enviadaEm && <p className="mt-1 text-xs text-success">Enviada em {new Date(enviadaEm).toLocaleString("pt-BR")}.</p>}
            {bloqueados > 0 && <p className="mt-1 text-xs text-destructive">{bloqueados} item(ns) com confiança abaixo de {limite}% precisam de revisão antes do envio.</p>}
            {!pronta && <p className="mt-1 text-xs text-muted-foreground">Disponível quando a versão mais recente terminar o processamento.</p>}
          </div>
          <Button className="rounded-xl" disabled={!pronta || bloqueados > 0 || busy || crono.length === 0} onClick={enviar}>
            {busy ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Send className="mr-2 size-4" />} {enviadaEm ? "Reenviar" : "Enviar"} para a obra
          </Button>
          <Button asChild variant="outline" className="rounded-xl"><Link to="/obras/$id" params={{ id: obraId }} search={{ tab: "etapas" }}>Ver obra</Link></Button>
        </div>
      </div>
      <div className="surface min-w-0 p-5">
        <SectionTitle title={`Cronograma proposto (${crono.length} etapas)`} />
        <ul className="space-y-2 text-sm">
          {crono.map((e) => (
            <li key={e.nome} className="rounded-xl border border-line p-3">
              <p className="font-medium">{e.nome}</p>
              <p className="text-xs text-muted-foreground">{fmtDate(e.inicio)} → {fmtDate(e.fim)} · {e.servicos.length} serviços</p>
            </li>
          ))}
          {crono.length === 0 && <li className="text-muted-foreground">Sem etapas planejadas ainda.</li>}
        </ul>
      </div>
      <div className="surface min-w-0 p-5">
        <SectionTitle title={`Materiais previstos (${materiais.length})`} />
        <ul className="max-h-96 divide-y divide-line overflow-y-auto text-sm">
          {materiais.map((m) => {
            const c = compras.find((x) => x.nome === m.nome && x.unidade === m.unidade);
            return (
              <li key={`${m.nome}|${m.unidade}`} className="flex gap-2 py-2">
                <span className="min-w-0 flex-1 truncate">{m.nome}</span>
                <span className="tabular-nums">{m.quantidade_prevista.toLocaleString("pt-BR")} {m.unidade}</span>
                {c?.comprar_ate && <span className="text-xs text-muted-foreground">até {fmtDate(c.comprar_ate)}</span>}
              </li>
            );
          })}
          {materiais.length === 0 && <li className="text-muted-foreground">Nenhum material quantificado.</li>}
        </ul>
      </div>
    </div>
  );
}
