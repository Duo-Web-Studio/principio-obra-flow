import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, ArrowLeft, Check, CheckCircle2, CircleDashed, ExternalLink, FolderInput, Loader2, Pencil, Plus, RefreshCw, Send, X, XCircle, ZoomIn } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { SectionTitle } from "@/components/shared/Reveal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfidenceBadge } from "@/components/analise/ConfidenceBadge";
import { EditarElemento } from "@/components/analise/EditarElemento";
import { CompararVersoes, NovaRevisaoButton, ObraIntegrada, Quantitativos } from "@/components/analise/IntegracaoObra";
import { AGENTES, agenteById, coordenadorDe, disciplinaNome, ORIGEM_INFO, STATUS_PAGINA, type AgenteId } from "@/lib/ia/agentes";
import {
  adicionarDocumentos, analiseQuery, gerarRecortesAnalise, atualizarDocumento, configDocumentalQuery, paginasQuery, aprovarConfiaveis, editarPendencia, removerElemento, responderPendencia, restaurarElemento, revisarElemento, tentarNovamente, urlDocumento, versaoQuery,
  type Documento, type Elemento, type Pagina, type Pendencia, type Tarefa,
} from "@/lib/ia/ia-api";
import { executarPasso, iniciarVersao, pausarAnalise, retentarPaginas } from "@/lib/ia/orquestrador.functions";
import { assinaturaPlano, desvincularObra, sincronizarObra, ultimaSincronizacao } from "@/lib/ia/sincronizar-obra";
import { fmtDate } from "@/lib/obras-api";
import { cn } from "@/lib/utils";
import { OUTROS, UploadDisciplinas, type ArquivoLocal } from "@/components/analise/UploadDisciplinas";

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

const STATUS_ANALISE: Record<string, string> = { rascunho: "Rascunho", processando: "Processando", revisao: "Em revisão", erro: "Com erro", pausada: "Pausada", enviada: "Enviada à obra" };

function Page() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ ...analiseQuery(id), refetchInterval: (q) => (q.state.data?.analise.status === "processando" ? 4000 : false) });
  const [versaoSel, setVersaoSel] = useState<string | null>(null);
  const ultima = data?.versoes[0];
  const ultimaProcessando = ultima?.status === "processando";
  const ultimaPausada = ultima?.status === "pausada";
  const pausar = useServerFn(pausarAnalise);
  const [pausando, setPausando] = useState(false);
  const alternarPausa = async () => {
    setPausando(true);
    try { await pausar({ data: { analiseId: id, pausar: !ultimaPausada } }); toast.success(ultimaPausada ? "Análise retomada." : "Análise pausada. Nenhuma etapa nova será executada."); await qc.invalidateQueries({ queryKey: ["ia"] }); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível."); }
    setPausando(false);
  };
  // Enquanto uma nova versão processa, a tela continua mostrando o último resultado pronto (nunca "volta do zero").
  const ultimaPronta = data?.versoes.find((v) => v.status !== "processando" && v.status !== "pausada" && v.status !== "erro");
  const versao = data?.versoes.find((v) => v.id === versaoSel) ?? ((ultimaProcessando || ultimaPausada) && ultimaPronta ? ultimaPronta : ultima);
  const processando = versao?.status === "processando";
  const { data: vd } = useQuery({ ...versaoQuery(versao?.id ?? ""), enabled: !!versao, refetchInterval: processando ? 3000 : false });
  const { data: vdNova } = useQuery({ ...versaoQuery(ultima?.id ?? ""), enabled: !!ultima && ultimaProcessando && versao?.id !== ultima.id, refetchInterval: 4000 });
  const anterior = data?.versoes.find((v) => v.numero === (versao?.numero ?? 0) - 1);
  const { data: vdAnt } = useQuery({ ...versaoQuery(anterior?.id ?? ""), enabled: !!anterior });
  const { data: paginas = [] } = useQuery({ ...paginasQuery(id), refetchInterval: ultimaProcessando ? 3000 : false });

  useOrquestrador(ultima?.id, ultimaProcessando, () => qc.invalidateQueries({ queryKey: ["ia"] }));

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
            {(ultimaProcessando || ultimaPausada) && (
              <Button variant={ultimaPausada ? "default" : "outline"} className="rounded-xl" disabled={pausando} onClick={alternarPausa}>
                {pausando ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}{ultimaPausada ? "Retomar análise" : "Pausar análise"}
              </Button>
            )}
            <Button asChild variant="ghost" className="rounded-xl"><Link to="/analise-ia"><ArrowLeft className="mr-2 size-4" /> Voltar</Link></Button>
          </div>
        }
      />

      {ultima && ultimaPausada && (
        <div className="mb-4 rounded-xl border border-border bg-muted/50 px-4 py-3 text-sm">
          Versão {ultima.numero} pausada por você. Nenhuma etapa nova é executada e nenhum crédito é consumido. O que já foi feito está salvo; use "Retomar análise" para continuar de onde parou.
        </div>
      )}
      {ultima && ultimaProcessando && versao && versao.id !== ultima.id && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3 text-sm">
          <div className="flex items-center gap-2">
            <Loader2 className="size-4 animate-spin text-primary" />
            <span>
              Atualizando para a versão {ultima.numero} ({ultima.motivo}) —{" "}
              {vdNova ? `${vdNova.tarefas.filter((t) => t.status === "concluido" || t.status === "ignorado").length} de ${vdNova.tarefas.length} etapas` : "carregando…"}.
              {" "}Você está vendo o resultado da versão {versao.numero} até a nova terminar.
            </span>
          </div>
          <Button size="sm" variant="outline" className="rounded-xl" onClick={() => setVersaoSel(ultima.id)}>Ver andamento</Button>
        </div>
      )}
      {versao && vd && (
        <>
          <Resumo versao={versao} vd={vd} limite={limite} paginas={paginas} />
          <Tabs defaultValue="cobertura" className="mt-5">
            <div className="w-full max-w-full overflow-x-auto pb-1">
              <TabsList className="rounded-xl">
                <TabsTrigger value="cobertura">Disciplinas e cobertura</TabsTrigger>
                <TabsTrigger value="agentes">Agentes</TabsTrigger>
                <TabsTrigger value="integrada">Obra integrada</TabsTrigger>
                <TabsTrigger value="quantitativos">Quantitativos</TabsTrigger>
                <TabsTrigger value="modelo">Modelo da obra ({vd.elementos.length})</TabsTrigger>
                <TabsTrigger value="pendencias">Pendências ({vd.pendencias.filter((p) => !p.resolvida).length})</TabsTrigger>
                <TabsTrigger value="documentos">Documentos ({documentos.length})</TabsTrigger>
                <TabsTrigger value="versoes">Versões</TabsTrigger>
                <TabsTrigger value="comparar">Comparar versões</TabsTrigger>
                <TabsTrigger value="enviar">Vincular à obra</TabsTrigger>
              </TabsList>
            </div>
            <TabsContent value="cobertura" className="mt-4"><Cobertura documentos={documentos} paginas={paginas} elementos={vd.elementos} pendencias={vd.pendencias} relacoes={vd.relacoes.length} /></TabsContent>
            <TabsContent value="agentes" className="mt-4"><Agentes tarefas={vd.tarefas} analiseId={id} processando={processando} onRetry={() => qc.invalidateQueries({ queryKey: ["ia"] })} versaoId={versao.id} /></TabsContent>
            <TabsContent value="integrada" className="mt-4"><ObraIntegrada elementos={vd.elementos} /></TabsContent>
            <TabsContent value="quantitativos" className="mt-4"><Quantitativos tarefas={vd.tarefas} elementos={vd.elementos} documentos={documentos} /></TabsContent>
            <TabsContent value="comparar" className="mt-4"><CompararVersoes versaoId={versao.id} numero={versao.numero} /></TabsContent>
            <TabsContent value="modelo" className="mt-4"><Modelo elementos={vd.elementos} documentos={documentos} limite={limite} versaoId={versao.id} analiseId={id} bloqueado={processando} onRecalculo={() => setVersaoSel(null)} /></TabsContent>
            <TabsContent value="pendencias" className="mt-4"><Pendencias pendencias={vd.pendencias} analiseId={id} processando={processando} /></TabsContent>
            <TabsContent value="documentos" className="mt-4"><Documentos documentos={documentos} analiseId={id} bloqueado={processando} onRevisao={() => setVersaoSel(null)} /></TabsContent>
            <TabsContent value="versoes" className="mt-4"><Versoes versoes={versoes} atual={vd.elementos} anterior={vdAnt?.elementos} numero={versao.numero} /></TabsContent>
            {/* Sempre montado: a obra vinculada se atualiza ao abrir a análise, em qualquer aba. */}
            <TabsContent value="enviar" forceMount className="mt-4 data-[state=inactive]:hidden">
              <Enviar analiseId={id} obraId={analise.obra_id} versaoId={versao.id} vinculada={analise.vinculada_obra} tarefas={vd.tarefas} elementos={vd.elementos} pendencias={vd.pendencias} limite={limite} pronta={versao.status === "revisao" && versao.id === versoes[0]?.id} />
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

function Resumo({ versao, vd, limite, paginas }: { versao: { numero: number; confianca: number | null; status: string; resumo: string }; vd: { tarefas: Tarefa[]; elementos: Elemento[]; pendencias: Pendencia[] }; limite: number; paginas: Pagina[] }) {
  const feitas = vd.tarefas.filter((t) => t.status === "concluido" || t.status === "ignorado").length;
  const revisar = vd.elementos.filter((e) => e.status_revisao === "pendente" && e.confianca < limite).length;
  const gasto = vd.tarefas.reduce((s, t) => s + (t.tokens ?? 0), 0) + paginas.reduce((s, p) => s + (p.tokens ?? 0), 0);
  const fmt = (n: number) => n >= 1000 ? `${Math.round(n / 1000)} mil` : String(n);
  const cards = [
    { l: "Tokens gastos", v: fmt(gasto) },
    { l: "Páginas validadas", v: `${paginas.filter((p) => p.status === "validada").length}/${paginas.length}` },
    { l: "Agentes concluídos", v: `${feitas}/${vd.tarefas.length}` },
    { l: "Elementos", v: String(vd.elementos.filter((e) => e.categoria === "elemento").length) },
    { l: "Materiais", v: String(vd.elementos.filter((e) => e.categoria === "material").length) },
    { l: "Serviços", v: String(vd.elementos.filter((e) => e.categoria === "servico").length) },
    { l: "Sem medida (a medir)", v: String(vd.elementos.filter((e) => e.categoria !== "elemento" && e.quantidade == null).length) },
    { l: "Exigem revisão", v: String(revisar) },
  ];
  return (
    <>
    {versao.resumo && <p className={cn("mb-3 rounded-xl px-4 py-2 text-sm font-medium", versao.resumo.startsWith("Análise completa") ? "bg-success/10 text-success" : "bg-warning/10")}>{versao.resumo}</p>}
    <div className="grid grid-cols-2 gap-3 md:grid-cols-5 lg:grid-cols-9">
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
    </>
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

const FINAIS = ["validada", "ilegivel", "erro"];
const COR_PAGINA: Record<string, string> = {
  pendente: "bg-line", lendo: "bg-primary/50 animate-pulse", interpretada: "bg-primary/40", revisando: "bg-primary/70 animate-pulse",
  validada: "bg-success", ilegivel: "bg-warning", erro: "bg-destructive",
};

function RetentarPaginas({ analiseId }: { analiseId: string }) {
  const qc = useQueryClient();
  const retentar = useServerFn(retentarPaginas);
  const [ocupado, setOcupado] = useState(false);
  return (
    <Button size="sm" variant="outline" className="mt-2" disabled={ocupado} onClick={async () => {
      setOcupado(true);
      try { const r = await retentar({ data: { analiseId } }); toast.success(`${r.paginas} página(s) voltaram para a fila.`); await qc.invalidateQueries({ queryKey: ["ia"] }); }
      catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível."); }
      setOcupado(false);
    }}>
      {ocupado ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />} Tentar novamente as páginas com erro
    </Button>
  );
}

function Cobertura({ documentos, paginas, elementos, pendencias, relacoes }: { documentos: Documento[]; paginas: Pagina[]; elementos: Elemento[]; pendencias: Pendencia[]; relacoes: number }) {
  const [abrir, setAbrir] = useState<string | null>(null);
  const grupos = new Map<string, Documento[]>();
  for (const d of documentos.filter((x) => x.formato === "pdf")) {
    const c = coordenadorDe(d.disciplina) ?? "outros";
    grupos.set(c, [...(grupos.get(c) ?? []), d]);
  }
  if (!grupos.size) return <div className="surface p-8 text-center text-sm text-muted-foreground">Nenhum PDF nesta análise.</div>;
  return (
    <div className="grid gap-4">
      <p className="text-xs text-muted-foreground">{relacoes} relações entre elementos no modelo da obra.</p>
      {[...grupos.entries()].map(([coord, docs]) => {
        const ids = new Set(docs.map((d) => d.id));
        const pg = paginas.filter((p) => ids.has(p.documento_id));
        const processadas = pg.filter((p) => FINAIS.includes(p.status) || p.status === "interpretada").length;
        const validadas = pg.filter((p) => p.status === "validada").length;
        const els = elementos.filter((e) => e.agente === coord);
        const pend = pendencias.filter((p) => p.agente === coord && !p.resolvida).length + pg.filter((p) => p.status === "ilegivel" || p.status === "erro").length;
        const terminou = pg.length > 0 && pg.every((p) => FINAIS.includes(p.status));
        const situacao = !terminou ? "Em processamento" : validadas === pg.length && pend === 0 ? "Concluída" : "Requer revisão";
        const porTipo = new Map<string, number>();
        for (const e of els) porTipo.set(e.tipo || "Outros", (porTipo.get(e.tipo || "Outros") ?? 0) + 1);
        return (
          <div key={coord} className="surface min-w-0 p-5">
            <div className="flex flex-wrap items-center gap-3">
              <p className="font-display min-w-0 flex-1 text-xl font-bold uppercase tracking-wide">{agenteById(coord)?.nome.replace("Coordenador ", "") ?? "Outros"}</p>
              <span className={cn("rounded-full px-3 py-1 text-xs font-semibold", situacao === "Concluída" ? "bg-success/15 text-success" : situacao === "Requer revisão" ? "bg-warning/15" : "bg-primary/10 text-primary")}>
                Análise documental: {situacao}
              </span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-3 lg:grid-cols-6">
              {[["Documentos", docs.length], ["Páginas", pg.length], ["Processadas", processadas], ["Validadas", validadas], ["Pendências", pend], ["Elementos", els.length]].map(([l, v]) => (
                <div key={l} className="rounded-xl bg-concrete/50 p-2.5"><p className="font-display text-xl font-bold tabular-nums">{v}</p><p className="text-xs text-muted-foreground">{l}</p></div>
              ))}
            </div>
            {porTipo.size > 0 && (
              <p className="mt-2 text-xs text-muted-foreground">{[...porTipo.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([t, n]) => `${t}: ${n}`).join(" · ")}</p>
            )}
            <div className="mt-4 space-y-3">
              {docs.map((d) => {
                const dp = pg.filter((p) => p.documento_id === d.id);
                const cons = d.consolidado as { itens?: unknown[] } | null;
                return (
                  <div key={d.id} className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <FileIcon />
                      <button type="button" className="min-w-0 truncate font-medium hover:underline" onClick={() => setAbrir(abrir === d.id ? null : d.id)}>{d.nome}</button>
                      <span className="text-xs text-muted-foreground">{d.tipo || disciplinaNome(d.disciplina)} · {dp.filter((p) => p.status === "validada").length}/{dp.length} validadas{cons ? ` · consolidado: ${cons.itens?.length ?? 0} itens` : ""}</span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {dp.map((p) => (
                        <span key={p.id} title={`Página ${p.numero}: ${STATUS_PAGINA[p.status] ?? p.status} · ${p.itens} itens${p.erro ? ` · ${p.erro}` : ""}`} className={cn("size-3 rounded-sm", COR_PAGINA[p.status] ?? "bg-line")} />
                      ))}
                    </div>
                    {dp.some((p) => p.status === "erro") && <RetentarPaginas analiseId={d.analise_id} />}
                    {abrir === d.id && (
                      <ul className="mt-2 grid gap-1 text-xs sm:grid-cols-2 lg:grid-cols-3">
                        {dp.map((p) => <li key={p.id} className="rounded-lg bg-concrete/40 px-2 py-1">Pág. {p.numero}: {STATUS_PAGINA[p.status] ?? p.status} · {p.itens} itens{p.erro ? <span className="text-destructive"> · {p.erro}</span> : null}</li>)}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
        {Object.entries(COR_PAGINA).map(([k, c]) => <span key={k} className="flex items-center gap-1"><span className={cn("size-3 rounded-sm", c)} />{STATUS_PAGINA[k]}</span>)}
      </div>
    </div>
  );
}

function FileIcon() {
  return <span className="size-2 shrink-0 rounded-full bg-primary" />;
}

const CATEGORIAS: Record<string, string> = { elemento: "Elemento", material: "Material", servico: "Serviço" };

function Modelo({ elementos, documentos, limite, versaoId, analiseId, bloqueado, onRecalculo }: { elementos: Elemento[]; documentos: Documento[]; limite: number; versaoId: string; analiseId: string; bloqueado: boolean; onRecalculo: () => void }) {
  const qc = useQueryClient();
  const iniciar = useServerFn(iniciarVersao);
  const editados = elementos.filter((e) => e.editado_manual).length;
  const recalcular = async () => {
    try {
      await iniciar({ data: { analiseId, reprocessar: ["quantitativos"], preservarLeitura: true, motivo: `Recálculo com ${editados} edição(ões) manual(is)` } });
      toast.success("Recalculando quantitativos, cronograma e compras com as suas edições.");
      onRecalculo();
      qc.invalidateQueries({ queryKey: ["ia"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível recalcular.");
    }
  };
  const [cat, setCat] = useState("todos");
  const [filtro, setFiltro] = useState("todos");
  const [edit, setEdit] = useState<Elemento | null>(null);
  const [novoItem, setNovoItem] = useState(false);
  const docNome = (id: string | null) => documentos.find((d) => d.id === id)?.nome ?? "—";
  const lista = elementos.filter((e) => (cat === "todos" || e.categoria === cat) && (filtro === "todos" || (filtro === "revisar" ? e.status_revisao === "pendente" && e.confianca < limite : filtro === "editados" ? e.editado_manual : filtro === "sem_medida" ? e.categoria !== "elemento" && e.quantidade == null : filtro === "removidos" ? e.removido_revisao : e.status_revisao === filtro)));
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
            <SelectItem value="sem_medida">Sem medida</SelectItem>
            <SelectItem value="editados">Editados manualmente</SelectItem>
            <SelectItem value="removidos">Excluídos</SelectItem>
          </SelectContent>
        </Select>
        <div className="flex-1" />
        <Button size="sm" variant="outline" className="rounded-lg" onClick={() => setNovoItem(true)}><Plus className="mr-1 size-4" /> Adicionar item</Button>
        {editados > 0 && <Button size="sm" className="rounded-lg" disabled={bloqueado} onClick={recalcular}><RefreshCw className="mr-1 size-4" /> Recalcular com edições ({editados})</Button>}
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
                  <tr key={e.id} className={cn("bg-card", (e.status_revisao === "rejeitado" || e.removido_revisao) && "opacity-50")}>
                    <td className="px-3 py-2">
                      <p className={cn("font-medium", e.removido_revisao && "line-through")}>{e.nome}{e.editado_manual && <span className="ml-2 rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">Editado manualmente</span>}{e.removido_revisao && <span className="ml-2 text-[10px] font-semibold text-destructive">Excluído</span>}</p>
                      <p className="text-xs text-muted-foreground">{e.ref ? `${e.ref} · ` : ""}{CATEGORIAS[e.categoria]} · {agenteById(e.agente)?.nome}{e.tipo ? ` · ${e.tipo}` : ""}</p>
                      <p className={cn("text-[11px]", e.origem_info === "inferido" ? "text-warning" : "text-muted-foreground/80")}>{ORIGEM_INFO[e.origem_info] ?? e.origem_info}{Object.keys((e.atributos as Record<string, string>) ?? {}).length ? ` · ${Object.entries(e.atributos as Record<string, string>).slice(0, 3).map(([k, v]) => `${k}: ${v}`).join(" · ")}` : ""}</p>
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
                        <Button size="icon" variant="ghost" className="size-7" aria-label="Editar" onClick={() => setEdit(e)}><Pencil className="size-3.5" /></Button>
                        {e.removido_revisao ? (
                          <Button size="icon" variant="ghost" className="size-7" aria-label="Restaurar" onClick={async () => { await restaurarElemento(e); refresh(); }}><RefreshCw className="size-3.5" /></Button>
                        ) : (
                          <Button size="icon" variant="ghost" className="size-7" aria-label="Excluir" onClick={async () => { const m = window.prompt(`Excluir "${e.nome}" da análise? Informe o motivo (opcional):`); if (m === null) return; await removerElemento(e, m); refresh(); }}><X className="size-4 text-destructive" /></Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {(edit || novoItem) && <EditarElemento el={edit} versaoId={versaoId} onClose={() => { setEdit(null); setNovoItem(false); }} onSaved={refresh} />}
    </div>
  );
}

function Pendencias({ pendencias, analiseId, processando }: { pendencias: Pendencia[]; analiseId: string; processando: boolean }) {
  const qc = useQueryClient();
  const iniciar = useServerFn(iniciarVersao);
  const [resp, setResp] = useState<Record<string, string>>({});
  const [recalculando, setRecalculando] = useState(false);
  // Respostas às perguntas do Complementador voltam para a análise: nova versão refaz só o complementador e o que depende dele.
  const respondidas = pendencias.filter((p) => p.agente === "complementador" && p.resolvida && p.resposta?.trim() && p.resposta !== "Marcada como resolvida").length;
  const recalcular = async () => {
    setRecalculando(true);
    try {
      await iniciar({ data: { analiseId, reprocessar: ["complementador"], preservarLeitura: true, motivo: `Recálculo com ${respondidas} resposta(s) do usuário` } });
      await qc.invalidateQueries({ queryKey: ["ia"] });
      toast.success("Recalculando os itens sem medida com as suas respostas.");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível recalcular."); }
    setRecalculando(false);
  };
  if (!pendencias.length) return <div className="surface p-8 text-center text-sm text-muted-foreground">Nenhuma pendência.</div>;
  return (
    <div className="grid gap-3">
      {respondidas > 0 && (
        <div className="surface flex flex-wrap items-center gap-3 p-4">
          <p className="min-w-0 flex-1 text-sm">{respondidas} pergunta(s) de medida respondida(s). Recalcule para os itens usarem as suas respostas.</p>
          <Button className="rounded-xl" disabled={processando || recalculando} onClick={recalcular}>
            {recalculando ? <Loader2 className="mr-2 size-4 animate-spin" /> : <RefreshCw className="mr-2 size-4" />} Recalcular com as respostas
          </Button>
        </div>
      )}
      {pendencias.map((p) => (
        <div key={p.id} className={cn("surface min-w-0 p-4", p.resolvida && "opacity-60")}>
          <div className="flex items-start gap-2">
            <AlertTriangle className={cn("mt-0.5 size-4 shrink-0", p.severidade === "alta" ? "text-destructive" : "text-warning")} />
            <div className="min-w-0 flex-1">
              <p className="break-words text-sm font-semibold">{p.titulo}</p>
              <p className="break-words text-xs text-muted-foreground">{p.descricao}</p>
              <p className="mt-1 text-[11px] text-muted-foreground/80">{p.tipo === "pergunta" ? "Pergunta" : "Inconsistência"} · severidade {p.severidade} · {agenteById(p.agente)?.nome}</p>
              {p.resolvida ? (
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                  <p className="min-w-0 flex-1 break-words"><b>Resposta:</b> {p.resposta || "—"}</p>
                  <Button size="sm" variant="ghost" className="h-7 rounded-lg" onClick={async () => { setResp({ ...resp, [p.id]: p.resposta ?? "" }); await editarPendencia(p.id, { resolvida: false }); qc.invalidateQueries({ queryKey: ["ia", "versao"] }); }}>Reabrir / editar</Button>
                </div>
              ) : (
                <div className="mt-2 flex gap-2">
                  <Input value={resp[p.id] ?? ""} onChange={(e) => setResp({ ...resp, [p.id]: e.target.value })} placeholder="Responder ou registrar a decisão…" className="h-9 rounded-lg" />
                  <Button size="sm" className="rounded-lg" disabled={!resp[p.id]} onClick={async () => { await responderPendencia(p.id, resp[p.id]!); qc.invalidateQueries({ queryKey: ["ia", "versao"] }); }}>Resolver</Button>
                  <Button size="sm" variant="ghost" className="rounded-lg" onClick={async () => { await editarPendencia(p.id, { resolvida: true, resposta: resp[p.id] || "Marcada como resolvida" }); qc.invalidateQueries({ queryKey: ["ia", "versao"] }); }}>Marcar resolvida</Button>
                </div>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

type PerfilDoc = { disciplina_predominante?: string; finalidade?: string; assuntos?: string[]; disciplinas_secundarias?: string[]; confianca?: number; pendente_revisao?: boolean; divergente?: boolean; revisado_usuario?: boolean };

function Documentos({ documentos, analiseId, bloqueado, onRevisao }: { documentos: Documento[]; analiseId: string; bloqueado: boolean; onRevisao: () => void }) {
  const qc = useQueryClient();
  const iniciar = useServerFn(iniciarVersao);
  const { data: config = [] } = useQuery(configDocumentalQuery);
  const [editar, setEditar] = useState<Documento | null>(null);
  const [form, setForm] = useState({ nome: "", descricao: "", disciplina: "" });
  const [adicionando, setAdicionando] = useState(false);
  const [novos, setNovos] = useState<ArquivoLocal[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [mover, setMover] = useState<string | null>(null);
  const marcar = (id: string) => setSel((x) => { const n = new Set(x); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  /** Move vários documentos de disciplina numa só nova versão (uma por documento gastava leitura e tempo à toa). */
  const moverSelecionados = async () => {
    if (!mover) return;
    const alvo = documentos.filter((d) => sel.has(d.id) && d.disciplina !== mover);
    setBusy("Movendo…");
    try {
      for (const d of alvo) await atualizarDocumento(d, { disciplina: mover });
      const coords = [...new Set([...alvo.map((d) => coordenadorDe(d.disciplina)), coordenadorDe(mover)].filter(Boolean))] as AgenteId[];
      if (alvo.length && coords.length) {
        await iniciar({ data: { analiseId, reprocessar: coords, preservarLeitura: true, motivo: `${alvo.length} documento(s) movido(s) para ${disciplinaNome(mover)}` } });
        onRevisao();
      }
      await qc.invalidateQueries({ queryKey: ["ia"] });
      toast.success(alvo.length ? `${alvo.length} documento(s) movido(s). As disciplinas afetadas serão atualizadas numa única versão.` : "Nada a mover: já estavam nessa disciplina.");
      setSel(new Set()); setMover(null);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível mover."); }
    setBusy(null);
  };
  const ampliar = async () => {
    setBusy("Preparando…");
    try {
      const r = await gerarRecortesAnalise(analiseId, setBusy);
      toast.success(r.paginas ? `Recortes ampliados gerados para ${r.paginas} prancha(s). Reprocesse o Complementador de medidas para usá-los.` : "Todas as pranchas grandes já têm recortes ampliados.");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível ampliar as pranchas."); }
    setBusy(null);
  };
  const abrir = async (d: Documento) => {
    try { window.open(await urlDocumento(d.caminho), "_blank", "noopener"); } catch (e) { toast.error(e instanceof Error ? e.message : "Erro ao abrir"); }
  };
  const salvar = async () => {
    if (!editar) return;
    setBusy("Salvando…");
    try {
      const mudouDisc = form.disciplina !== editar.disciplina;
      await atualizarDocumento(editar, { nome_exibicao: form.nome.trim() || null, descricao: form.descricao.trim() || null, disciplina: form.disciplina });
      if (mudouDisc) {
        const coords = [coordenadorDe(editar.disciplina), coordenadorDe(form.disciplina)].filter(Boolean) as AgenteId[];
        if (coords.length) {
          await iniciar({ data: { analiseId, reprocessar: coords, preservarLeitura: true, motivo: `Disciplina corrigida: ${editar.nome_exibicao || editar.nome}` } });
          onRevisao();
        }
      }
      await qc.invalidateQueries({ queryKey: ["ia"] });
      toast.success(mudouDisc ? "Documento movido. As disciplinas afetadas serão atualizadas." : "Documento atualizado.");
      setEditar(null);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível salvar."); }
    setBusy(null);
  };
  const enviarNovos = async () => {
    setBusy("Enviando…");
    try {
      await adicionarDocumentos(analiseId, novos, setBusy);
      await iniciar({ data: { analiseId, reprocessar: ["triagem"], disciplinas: [...new Set(novos.map((n) => n.disciplina))], preservarLeitura: true, motivo: `${novos.length} documento(s) adicionado(s)` } });
      onRevisao();
      await qc.invalidateQueries({ queryKey: ["ia"] });
      toast.success("Documentos adicionados. Só os novos arquivos serão lidos.");
      setNovos([]); setAdicionando(false);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível enviar."); }
    setBusy(null);
  };
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-end gap-2">
        {busy && !editar && !adicionando && <p className="min-w-0 flex-1 truncate text-xs text-muted-foreground"><Loader2 className="mr-1 inline size-3.5 animate-spin" />{busy}</p>}
        {sel.size > 0 && <Button variant="outline" className="rounded-xl" disabled={bloqueado || !!busy} onClick={() => setMover("")}><FolderInput className="mr-2 size-4" /> Mover {sel.size} para…</Button>}
        <Button variant="outline" className="rounded-xl" disabled={!!busy} onClick={ampliar} title="Gera recortes em alta resolução das pranchas grandes (A2 a A0), para a IA ler cotas e cortes pequenos"><ZoomIn className="mr-2 size-4" /> Ampliar pranchas</Button>
        <Button className="rounded-xl" disabled={bloqueado} onClick={() => setAdicionando(true)}><Plus className="mr-2 size-4" /> Adicionar documentos</Button>
      </div>
      {documentos.map((d) => {
        const perfil = (d.perfil ?? null) as PerfilDoc | null;
        return (
          <div key={d.id} className="surface min-w-0 p-4">
            <div className="flex flex-wrap items-start gap-3">
              <Checkbox className="mt-1" checked={sel.has(d.id)} disabled={bloqueado} onCheckedChange={() => marcar(d.id)} aria-label={`Selecionar ${d.nome_exibicao || d.nome}`} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{d.nome_exibicao || d.nome}</p>
                <p className="truncate text-xs text-muted-foreground">{d.nome_exibicao ? `${d.nome} · ` : ""}{disciplinaNome(d.disciplina)} · {d.paginas || "—"} pág.</p>
                {d.descricao && <p className="mt-1 text-xs text-muted-foreground">{d.descricao}</p>}
              </div>
              <div className="flex shrink-0 flex-wrap justify-end gap-1">
                <Button size="sm" variant="ghost" disabled={bloqueado} onClick={() => { setEditar(d); setForm({ nome: d.nome_exibicao ?? "", descricao: d.descricao ?? "", disciplina: d.disciplina }); }}><Pencil className="mr-1 size-3.5" /> Editar</Button>
                <NovaRevisaoButton analiseId={analiseId} documento={d} disabled={bloqueado} onDone={onRevisao} />
                <Button size="sm" variant="ghost" onClick={() => abrir(d)}><ExternalLink className="mr-1 size-3.5" /> Abrir</Button>
              </div>
            </div>
            {d.formato === "pdf" && (
              <div className="mt-3 rounded-xl bg-concrete/50 p-3 text-xs">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <p className="font-semibold uppercase tracking-wider text-muted-foreground">Conteúdo identificado pela IA</p>
                  {perfil?.pendente_revisao && <span className="rounded-md bg-warning/15 px-1.5 py-0.5 font-medium">Pendente de revisão</span>}
                  {perfil?.revisado_usuario && <span className="rounded-md bg-success/10 px-1.5 py-0.5 font-medium text-success">Revisado</span>}
                  {perfil?.confianca != null && <span className="text-muted-foreground">certeza {perfil.confianca}%</span>}
                </div>
                {!perfil ? <p className="text-muted-foreground">Ainda não interpretado.</p> : (
                  <>
                    {perfil.finalidade && <p className="mb-1">{perfil.finalidade}</p>}
                    {perfil.divergente && perfil.disciplina_predominante && <p className="mb-1 text-warning-foreground">O conteúdo indica {disciplinaNome(perfil.disciplina_predominante)}, diferente da disciplina escolhida.</p>}
                    {!!perfil.assuntos?.length && <div className="flex flex-wrap gap-1">{perfil.assuntos.map((x) => <span key={x} className="rounded-md border border-line bg-background px-1.5 py-0.5">{x}</span>)}</div>}
                    {!!perfil.disciplinas_secundarias?.length && <p className="mt-1 text-muted-foreground">Também contém: {perfil.disciplinas_secundarias.map(disciplinaNome).join(", ")}</p>}
                  </>
                )}
              </div>
            )}
          </div>
        );
      })}

      <Dialog open={!!editar} onOpenChange={(o) => !o && setEditar(null)}>
        <DialogContent className="rounded-2xl">
          <DialogHeader><DialogTitle>Editar documento</DialogTitle></DialogHeader>
          <div className="grid gap-3">
            <p className="text-xs text-muted-foreground">Arquivo original: {editar?.nome}</p>
            <Input value={form.nome} placeholder={editar?.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} aria-label="Nome exibido" className="rounded-xl" />
            <Input value={form.descricao} placeholder="Descrição (opcional)" onChange={(e) => setForm({ ...form, descricao: e.target.value })} aria-label="Descrição" className="rounded-xl" />
            <Select value={form.disciplina} onValueChange={(v) => setForm({ ...form, disciplina: v })}>
              <SelectTrigger className="rounded-xl" aria-label="Disciplina"><SelectValue /></SelectTrigger>
              <SelectContent className="rounded-xl">
                {config.map((c) => <SelectItem key={c.id} value={c.id} className="rounded-lg">{c.nome}</SelectItem>)}
                <SelectItem value={OUTROS} className="rounded-lg">Não classificado</SelectItem>
              </SelectContent>
            </Select>
            {editar && form.disciplina !== editar.disciplina && <p className="text-xs text-muted-foreground">O arquivo e a leitura das páginas são mantidos; só as disciplinas envolvidas serão atualizadas.</p>}
          </div>
          <DialogFooter><Button className="rounded-xl" disabled={!!busy} onClick={salvar}>{busy ?? "Salvar"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={mover !== null} onOpenChange={(o) => !o && !busy && setMover(null)}>
        <DialogContent className="rounded-2xl">
          <DialogHeader><DialogTitle>Mover {sel.size} documento(s)</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Os arquivos e a leitura das páginas são mantidos; as disciplinas envolvidas são atualizadas numa única nova versão.</p>
          <Select value={mover ?? ""} onValueChange={setMover}>
            <SelectTrigger className="rounded-xl" aria-label="Nova disciplina"><SelectValue placeholder="Escolha a disciplina" /></SelectTrigger>
            <SelectContent className="rounded-xl">
              {config.map((c) => <SelectItem key={c.id} value={c.id} className="rounded-lg">{c.nome}</SelectItem>)}
              <SelectItem value={OUTROS} className="rounded-lg">Não classificado</SelectItem>
            </SelectContent>
          </Select>
          <DialogFooter><Button className="rounded-xl" disabled={!mover || !!busy} onClick={moverSelecionados}>{busy ?? "Mover"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={adicionando} onOpenChange={(o) => !busy && setAdicionando(o)}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto rounded-2xl">
          <DialogHeader><DialogTitle>Adicionar documentos</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Os resultados atuais são mantidos; apenas os novos arquivos serão lidos e unidos à análise.</p>
          <UploadDisciplinas disciplinas={config} arquivos={novos} setArquivos={setNovos} />
          <DialogFooter><Button className="rounded-xl" disabled={!novos.length || !!busy} onClick={enviarNovos}>{busy ? <><Loader2 className="mr-2 size-4 animate-spin" /><span className="max-w-60 truncate">{busy}</span></> : `Enviar ${novos.length} arquivo(s)`}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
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

function Enviar({ analiseId, obraId, versaoId, vinculada, tarefas, elementos, pendencias, limite, pronta }: { analiseId: string; obraId: string; versaoId: string; vinculada: boolean; tarefas: Tarefa[]; elementos: Elemento[]; pendencias: Pendencia[]; limite: number; pronta: boolean }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const saida = (a: string) => tarefas.find((t) => t.agente === a)?.saida as Record<string, unknown> | undefined;
  const crono = (saida("cronograma")?.["etapas"] as CronoEtapa[] | undefined) ?? [];
  const rejeitados = new Set(elementos.filter((e) => e.status_revisao === "rejeitado").map((e) => e.id));
  const compras = (saida("compras")?.["itens"] as Compra[] | undefined) ?? [];
  const materiais = ((saida("previsao_materiais")?.["materiais"] as MatPrev[] | undefined) ?? [])
    .filter((m) => !m.elementos.every((id) => rejeitados.has(id)))
    .map((m) => ({ ...m, comprar_ate: compras.find((x) => x.nome === m.nome && x.unidade === m.unidade)?.comprar_ate ?? null }));
  const bloqueados = elementos.filter((e) => e.status_revisao === "pendente" && e.confianca < limite).length;
  const semMedida = elementos.filter((e) => e.categoria !== "elemento" && e.quantidade == null && e.status_revisao !== "rejeitado").length;
  const graves = pendencias.filter((p) => p.severidade === "alta" && !p.resolvida).length;
  const assinatura = assinaturaPlano(crono, materiais);
  const { data: ultima, refetch } = useQuery({ queryKey: ["ia", "sinc", analiseId], queryFn: () => ultimaSincronizacao(analiseId) });
  const rodando = useRef(false);

  const sincronizar = async (manual: boolean) => {
    if (rodando.current) return;
    rodando.current = true;
    setBusy(true);
    try {
      const r = await sincronizarObra(analiseId, obraId, versaoId, crono, materiais);
      await qc.invalidateQueries();
      await refetch();
      toast.success(manual ? "Análise vinculada: o planejamento da obra foi atualizado." : `Planejamento da obra atualizado: ${r.criados} novos, ${r.alterados} alterados, ${r.materiais} materiais.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao atualizar a obra");
    } finally {
      rodando.current = false;
      setBusy(false);
    }
  };

  const podeSinc = pronta && bloqueados === 0 && graves === 0 && crono.length > 0;
  useEffect(() => {
    if (vinculada && podeSinc && ultima !== undefined && ultima?.assinatura !== assinatura) void sincronizar(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vinculada, podeSinc, assinatura, ultima]);

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="surface p-5 lg:col-span-2">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{vinculada ? "Vinculada à obra" : "Vincular à obra"}</p>
            <p className="text-sm text-muted-foreground">
              {vinculada
                ? "Etapas, serviços e materiais da obra se atualizam sozinhos quando esta análise muda. Ajustes feitos na obra (datas, progresso, responsável) são preservados."
                : "Cria as etapas, serviços e materiais na obra e mantém o planejamento atualizado automaticamente a cada nova versão ou revisão."}
            </p>
            {ultima && <p className="mt-1 text-xs text-success">Última atualização em {new Date(ultima.created_at).toLocaleString("pt-BR")}.</p>}
            {semMedida > 0 && <p className="mt-1 text-xs text-muted-foreground">{semMedida} item(ns) ainda sem medida: serviços entram na obra como "a medir"; materiais sem quantidade ficam fora da previsão até a medida ser informada (aba Pendências).</p>}
            {bloqueados > 0 && <p className="mt-1 text-xs text-destructive">{bloqueados} item(ns) com confiança abaixo de {limite}% precisam de revisão{vinculada ? " para a obra ser atualizada" : " antes de vincular"}.</p>}
            {graves > 0 && <p className="mt-1 text-xs text-destructive">{graves} pendência(s) grave(s) precisam ser resolvidas na aba Pendências{vinculada ? " para a obra ser atualizada" : " antes de vincular"}.</p>}
            {!pronta && <p className="mt-1 text-xs text-muted-foreground">{vinculada ? "A obra será atualizada quando o processamento terminar." : "Disponível quando a versão mais recente terminar o processamento."}</p>}
          </div>
          {vinculada ? (
            <Button variant="outline" className="rounded-xl" disabled={busy} onClick={async () => { await desvincularObra(analiseId); await qc.invalidateQueries(); toast.success("Atualizações automáticas desligadas."); }}>Desvincular</Button>
          ) : (
            <Button className="rounded-xl" disabled={!podeSinc || busy} onClick={() => sincronizar(true)}>
              {busy ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Send className="mr-2 size-4" />} Vincular à obra
            </Button>
          )}
          {busy && vinculada && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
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
