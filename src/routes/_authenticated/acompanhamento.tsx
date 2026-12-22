import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardEdit, TrendingDown, TrendingUp } from "lucide-react";
import { motion } from "motion/react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { StatCard } from "@/components/shared/StatCard";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { Reveal } from "@/components/shared/Reveal";
import { ObraSelect, pickObra } from "@/components/obras/ObraSelect";
import { formatNumber } from "@/data/mock";
import { invalidateObras, materiaisObraQuery, movimentosObraQuery, obrasQuery, todayISO, updateServico } from "@/lib/obras-api";
import { planejarMateriais } from "@/lib/estoque";
import { cn } from "@/lib/utils";
import { useSession } from "./route";

export const Route = createFileRoute("/_authenticated/acompanhamento")({
  head: () => ({
    meta: [
      { title: "Acompanhamento da execução — Princípio Gestão de Obras" },
      { name: "description", content: "Planejado x realizado por etapa e por material, com atualização de andamento em campo." },
      { property: "og:title", content: "Acompanhamento — Princípio" },
      { property: "og:description", content: "Compare o avanço previsto com o executado e registre o andamento." },
    ],
  }),
  component: Page,
});

/** Consumo (saídas) por mês nos últimos 6 meses, do mais antigo ao atual. */
function serieMensal(movs: { tipo: string; data: string; quantidade: number }[]) {
  const hoje = new Date();
  const meses = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(hoje.getFullYear(), hoje.getMonth() - 5 + i, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });
  return meses.map((m) => movs.filter((x) => x.tipo === "saida" && x.data.startsWith(m)).reduce((s, x) => s + Number(x.quantidade), 0));
}

function Page() {
  const qc = useQueryClient();
  const isAdmin = useSession().role === "admin";
  const { data: obras = [], isLoading } = useQuery(obrasQuery);
  const [obraId, setObraId] = useState<string>();
  const obra = pickObra(obras, obraId);
  const { data: previstos = [] } = useQuery({ ...materiaisObraQuery(obra?.id ?? ""), enabled: !!obra });
  const { data: movimentos = [] } = useQuery({ ...movimentosObraQuery(obra?.id ?? ""), enabled: !!obra });

  const [open, setOpen] = useState(false);
  const [etapaId, setEtapaId] = useState("");
  const [servicoId, setServicoId] = useState("");
  const [pct, setPct] = useState(0);
  const [saving, setSaving] = useState(false);

  const materiais = useMemo(() => {
    const linhas = planejarMateriais(previstos, movimentos, todayISO()).filter((l) => l.previsto > 0 && (l.consumido > 0 || l.descartado > 0 || l.estoque > 0));
    return linhas.slice(0, 8).map((l) => ({ ...l, serie: serieMensal(movimentos.filter((m) => `${m.material.trim().toLowerCase()}|${m.unidade.trim().toLowerCase()}` === l.chave)) }));
  }, [previstos, movimentos]);

  if (isLoading) return null;
  if (!obra) return <div className="surface p-10 text-center text-sm text-muted-foreground">Cadastre uma obra para acompanhar a execução.</div>;

  const comServicos = obra.etapas.filter((e) => e.servicos.length);
  const emExecucao = obra.etapas.filter((e) => e.progresso < 100 && (e.previsto > 0 || e.progresso > 0));
  const rows = emExecucao.length ? emExecucao : obra.etapas;
  const etapa = obra.etapas.find((e) => e.id === etapaId);
  const diff = obra.progresso - obra.previsto;

  const abrir = () => {
    const e = emExecucao.find((x) => x.servicos.length) ?? comServicos[0];
    const s = e?.servicos.find((x) => x.progresso < 100) ?? e?.servicos[0];
    setEtapaId(e?.id ?? "");
    setServicoId(s?.id ?? "");
    setPct(s?.progresso ?? 0);
    setOpen(true);
  };

  const salvar = async () => {
    const servico = etapa?.servicos.find((s) => s.id === servicoId);
    if (!servico) return;
    setSaving(true);
    try {
      await updateServico(servico.id, { progresso: pct });
      await invalidateObras(qc);
      toast.success("Andamento atualizado.", { description: `${servico.nome} · ${pct}% concluído` });
      setOpen(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Acompanhamento"
        description={`${obra.nome} · Diferença entre o planejado e o realizado. O andamento registrado aqui atualiza o cronograma.`}
        actions={
          <>
            <ObraSelect obras={obras} value={obra} onChange={setObraId} />
            {isAdmin && comServicos.length > 0 && <Button className="rounded-xl" onClick={abrir}><ClipboardEdit /> Atualizar andamento</Button>}
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Planejado" numericValue={obra.previsto} format={(v) => `${Math.round(v)}%`} progress={obra.previsto} />
        <StatCard label="Executado" numericValue={obra.progresso} format={(v) => `${Math.round(v)}%`} progress={obra.progresso} tone="primary" delay={0.05} />
        <StatCard
          label="Diferença"
          value={`${diff > 0 ? "+" : ""}${diff}%`}
          hint={
            <span className={cn("flex items-center gap-1", diff < 0 ? "text-primary" : "text-success")}>
              {diff < 0 ? <TrendingDown className="size-3.5" /> : <TrendingUp className="size-3.5" />}
              {diff < 0 ? "Abaixo do previsto" : diff > 0 ? "Acima do previsto" : "No previsto"}
            </span>
          }
          delay={0.1}
        />
      </div>

      <Reveal delay={0.15} className="surface p-5">
        <h3 className="mb-4 font-display text-xl font-bold">{emExecucao.length ? "Etapas em execução" : "Etapas"}</h3>
        {rows.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma etapa cadastrada nesta obra.</p>}
        <div className="space-y-5">
          {rows.map((e) => {
            const d = e.progresso - e.previsto;
            return (
              <div key={e.id}>
                <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                  <span className="truncate font-medium">{e.nome}</span>
                  <span className="whitespace-nowrap text-xs text-muted-foreground">Previsto <b className="text-foreground">{e.previsto}%</b> · Realizado <b className="text-primary">{e.progresso}%</b></span>
                </div>
                <div className="relative">
                  <ProgressBar value={e.progresso} size="lg" />
                  <span className="absolute top-1/2 h-4 w-0.5 -translate-y-1/2 bg-structural" style={{ left: `${e.previsto}%` }} title={`Previsto ${e.previsto}%`} />
                </div>
                <p className={cn("mt-1 text-xs", d < 0 ? "text-primary" : "text-success")}>{d === 0 ? "No prazo" : `${d > 0 ? "+" : ""}${d}% em relação ao previsto`}</p>
              </div>
            );
          })}
        </div>
      </Reveal>

      <Reveal delay={0.25}>
        <div className="mb-3">
          <h3 className="font-display text-xl font-bold">Previsto x realizado — materiais</h3>
          <p className="text-xs text-muted-foreground">Utilizado (saídas) comparado ao previsto, com o descartado à parte; barras: uso nos últimos 6 meses</p>
        </div>
        {materiais.length === 0 && (
          <div className="surface p-8 text-center text-sm text-muted-foreground">
            Sem dados de consumo ainda. Os materiais previstos vêm da análise de projetos vinculada à obra, e o consumo das saídas registradas em Materiais.
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {materiais.map((m, i) => {
            const d = m.consumido - m.previsto;
            const pctDiff = m.previsto ? (d / m.previsto) * 100 : 0;
            const above = d > 0;
            const max = Math.max(...m.serie);
            return (
              <motion.div key={m.chave} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + i * 0.05 }} className="surface surface-hover p-5">
                <p className="font-display text-lg font-bold">{m.material}</p>
                <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                  <div><p className="text-[11px] uppercase tracking-wider text-muted-foreground">Previsto</p><p className="font-semibold tabular-nums">{formatNumber(m.previsto)} {m.unidade}</p></div>
                  <div><p className="text-[11px] uppercase tracking-wider text-muted-foreground">Consumido</p><p className="font-semibold tabular-nums">{formatNumber(m.consumido)} {m.unidade}</p></div>
                </div>
                <div className="mt-3 flex items-end justify-between">
                  <div>
                    <p className={cn("kpi text-2xl", above ? "text-primary" : "text-success")}>{d > 0 ? "+" : ""}{formatNumber(Math.round(d * 100) / 100)}</p>
                    <p className={cn("flex items-center gap-1 text-xs", above ? "text-primary" : "text-success")}>{above ? <TrendingUp className="size-3.5" /> : <TrendingDown className="size-3.5" />}{pctDiff > 0 ? "+" : ""}{pctDiff.toFixed(1).replace(".", ",")}%</p>
                  </div>
                  <div className="flex h-10 items-end gap-1">
                    {m.serie.map((v, j) => (
                      <motion.span key={j} initial={{ height: 0 }} animate={{ height: `${max ? (v / max) * 100 : 0}%` }} transition={{ delay: 0.4 + j * 0.05 }} className={cn("w-2 rounded-sm", j === m.serie.length - 1 ? (above ? "bg-primary" : "bg-success") : "bg-border")} />
                    ))}
                  </div>
                </div>
                {m.descartado > 0 && <p className="mt-3 text-xs text-muted-foreground">Descartado: <b className="text-primary">{formatNumber(m.descartado)} {m.unidade}</b> ({((m.descartado / (m.consumido + m.descartado)) * 100).toFixed(1).replace(".", ",")}% de perda)</p>}
                {above && <p className="mt-3 rounded-lg bg-primary/[0.06] px-2.5 py-1.5 text-xs text-primary">Consumo acima do previsto.</p>}
              </motion.div>
            );
          })}
        </div>
      </Reveal>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="rounded-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">Atualizar andamento</DialogTitle>
            <DialogDescription>Registre o avanço do serviço executado. O progresso da etapa e da obra é recalculado.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-1.5">
              <Label className="text-xs text-muted-foreground">Etapa</Label>
              <Select
                value={etapaId}
                onValueChange={(v) => {
                  setEtapaId(v);
                  const first = obra.etapas.find((e) => e.id === v)?.servicos[0];
                  setServicoId(first?.id ?? "");
                  setPct(first?.progresso ?? 0);
                }}
              >
                <SelectTrigger className="h-10 rounded-xl"><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent className="rounded-xl">{comServicos.map((e) => <SelectItem key={e.id} value={e.id}>{e.nome}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label className="text-xs text-muted-foreground">Serviço</Label>
              <Select value={servicoId} onValueChange={(v) => { setServicoId(v); setPct(etapa?.servicos.find((s) => s.id === v)?.progresso ?? 0); }}>
                <SelectTrigger className="h-10 rounded-xl"><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent className="rounded-xl">{etapa?.servicos.map((s) => <SelectItem key={s.id} value={s.id}>{s.nome}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <div className="flex items-center justify-between"><Label className="text-xs text-muted-foreground">Percentual concluído</Label><span className="kpi text-2xl text-primary">{pct}%</span></div>
              <Slider value={[pct]} onValueChange={(v) => setPct(v[0] ?? 0)} max={100} step={1} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" className="rounded-xl" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button className="rounded-xl" onClick={salvar} disabled={saving || !servicoId}>{saving ? "Salvando..." : "Salvar andamento"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
