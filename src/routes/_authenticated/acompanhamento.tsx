import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Camera, ClipboardEdit, TrendingDown, TrendingUp } from "lucide-react";
import { motion } from "motion/react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { StatCard } from "@/components/shared/StatCard";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { Reveal } from "@/components/shared/Reveal";
import { useDemo } from "@/lib/demo-store";
import { acompanhamentoEtapas, previstoRealizadoMateriais, formatNumber } from "@/data/mock";
import { cn } from "@/lib/utils";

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

function Page() {
  const { etapas, updateServicoProgresso } = useDemo();
  const [open, setOpen] = useState(false);
  const [etapaId, setEtapaId] = useState("alvenaria");
  const [servicoId, setServicoId] = useState("alv-1");
  const [pct, setPct] = useState(72);
  const [foto, setFoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const etapa = etapas.find((e) => e.id === etapaId);

  const salvar = () => {
    setSaving(true);
    setTimeout(() => {
      updateServicoProgresso(etapaId, servicoId, pct);
      setSaving(false);
      setOpen(false);
      toast.success("Andamento atualizado.", { description: `${etapa?.servicos.find((s) => s.id === servicoId)?.nome} · ${pct}% concluído` });
    }, 800);
  };

  const alv = etapas.find((e) => e.id === "alvenaria");
  const rows = acompanhamentoEtapas.map((r) => (r.etapaId === "alvenaria" && alv ? { ...r, realizado: alv.progresso } : r));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Acompanhamento"
        description="Residencial Aurora · Diferença entre o planejado e o realizado. O andamento registrado em campo realimenta o cronograma."
        actions={<Button className="rounded-xl" onClick={() => setOpen(true)}><ClipboardEdit /> Atualizar andamento</Button>}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Planejado" numericValue={34} format={(v) => `${Math.round(v)}%`} progress={34} />
        <StatCard label="Executado" numericValue={32} format={(v) => `${Math.round(v)}%`} progress={32} tone="primary" delay={0.05} />
        <StatCard label="Diferença" value="-2%" hint={<span className="flex items-center gap-1 text-primary"><TrendingDown className="size-3.5" />Levemente abaixo do previsto</span>} delay={0.1} />
      </div>

      <Reveal delay={0.15} className="surface p-5">
        <h3 className="mb-4 font-display text-xl font-bold">Etapas em execução</h3>
        <div className="space-y-5">
          {rows.map((e) => (
            <div key={e.nome}>
              <div className="mb-2 flex items-center justify-between text-sm">
                <span className="font-medium">{e.nome}</span>
                <span className="text-xs text-muted-foreground">Previsto <b className="text-foreground">{e.previsto}%</b> · Realizado <b className="text-primary">{e.realizado}%</b></span>
              </div>
              <div className="relative">
                <ProgressBar value={e.realizado} size="lg" />
                <span className="absolute top-1/2 h-4 w-0.5 -translate-y-1/2 bg-structural" style={{ left: `${e.previsto}%` }} title={`Previsto ${e.previsto}%`} />
              </div>
              <p className={cn("mt-1 text-xs", e.realizado - e.previsto < 0 ? "text-primary" : "text-success")}>{e.realizado - e.previsto === 0 ? "No prazo" : `${e.realizado - e.previsto > 0 ? "+" : ""}${e.realizado - e.previsto}% em relação ao previsto`}</p>
            </div>
          ))}
        </div>
      </Reveal>

      <Reveal delay={0.25}>
        <div className="mb-3 flex items-end justify-between">
          <div>
            <h3 className="font-display text-xl font-bold">Previsto x realizado — materiais</h3>
            <p className="text-xs text-muted-foreground">Consumo acumulado desde o início da obra</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {previstoRealizadoMateriais.map((m, i) => {
            const diff = m.consumido - m.previsto;
            const pctDiff = (diff / m.previsto) * 100;
            const above = diff > 0;
            const max = Math.max(...m.serie);
            return (
              <motion.div key={m.nome} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + i * 0.05 }} className="surface surface-hover p-5">
                <p className="font-display text-lg font-bold">{m.nome}</p>
                <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                  <div><p className="text-[11px] uppercase tracking-wider text-muted-foreground">Previsto</p><p className="font-semibold tabular-nums">{formatNumber(m.previsto)} {m.unidade}</p></div>
                  <div><p className="text-[11px] uppercase tracking-wider text-muted-foreground">Consumido</p><p className="font-semibold tabular-nums">{formatNumber(m.consumido)} {m.unidade}</p></div>
                </div>
                <div className="mt-3 flex items-end justify-between">
                  <div>
                    <p className={cn("kpi text-2xl", above ? "text-primary" : "text-success")}>{diff > 0 ? "+" : ""}{formatNumber(diff)}</p>
                    <p className={cn("flex items-center gap-1 text-xs", above ? "text-primary" : "text-success")}>{above ? <TrendingUp className="size-3.5" /> : <TrendingDown className="size-3.5" />}{pctDiff > 0 ? "+" : ""}{pctDiff.toFixed(1).replace(".", ",")}%</p>
                  </div>
                  <div className="flex h-10 items-end gap-1">
                    {m.serie.map((v, j) => (
                      <motion.span key={j} initial={{ height: 0 }} animate={{ height: `${max ? (v / max) * 100 : 0}%` }} transition={{ delay: 0.4 + j * 0.05 }} className={cn("w-2 rounded-sm", j === m.serie.length - 1 ? (above ? "bg-primary" : "bg-success") : "bg-border")} />
                    ))}
                  </div>
                </div>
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
            <DialogDescription>Registre o avanço do serviço executado hoje.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-1.5">
              <Label className="text-xs text-muted-foreground">Etapa</Label>
              <Select value={etapaId} onValueChange={(v) => { setEtapaId(v); const first = etapas.find((e) => e.id === v)?.servicos[0]; if (first) { setServicoId(first.id); setPct(first.progresso); } }}>
                <SelectTrigger className="h-10 rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent className="rounded-xl">{etapas.filter((e) => e.servicos.length).map((e) => <SelectItem key={e.id} value={e.id}>{e.nome}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label className="text-xs text-muted-foreground">Serviço</Label>
              <Select value={servicoId} onValueChange={(v) => { setServicoId(v); setPct(etapa?.servicos.find((s) => s.id === v)?.progresso ?? 0); }}>
                <SelectTrigger className="h-10 rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent className="rounded-xl">{etapa?.servicos.map((s) => <SelectItem key={s.id} value={s.id}>{s.nome}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <div className="flex items-center justify-between"><Label className="text-xs text-muted-foreground">Percentual concluído</Label><span className="kpi text-2xl text-primary">{pct}%</span></div>
              <Slider value={[pct]} onValueChange={(v) => setPct(v[0] ?? 0)} max={100} step={1} />
            </div>
            <div className="grid gap-1.5"><Label className="text-xs text-muted-foreground">Quantidade executada</Label><Input className="h-10 rounded-xl" placeholder="Ex.: 198 m²" defaultValue="198 m²" /></div>
            <div className="grid gap-1.5"><Label className="text-xs text-muted-foreground">Observação</Label><Textarea className="rounded-xl" placeholder="Ex.: Equipe reforçada; frente liberada para elétrica." /></div>
            <button type="button" onClick={() => setFoto(true)} className={cn("flex items-center justify-center gap-2 rounded-xl border border-dashed border-border py-4 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-primary", foto && "border-success bg-success/5 text-success")}>
              <Camera className="size-4" />{foto ? "1 foto anexada" : "Adicionar foto"}
            </button>
          </div>
          <DialogFooter>
            <Button variant="ghost" className="rounded-xl" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button className="rounded-xl" onClick={salvar} disabled={saving}>{saving ? "Salvando..." : "Salvar andamento"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
