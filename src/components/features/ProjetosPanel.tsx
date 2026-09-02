import { useRef, useState } from "react";
import { Check, FileText, Loader2, UploadCloud, Pencil } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Reveal } from "@/components/shared/Reveal";
import { projetos as seed } from "@/data/mock";
import { cn } from "@/lib/utils";

type Phase = "idle" | "enviando" | "analisando" | "processado";

const identificadas: [string, string][] = [
  ["Área construída", "4.850 m²"],
  ["Pavimentos", "4"],
  ["Ambientes identificados", "38"],
  ["Elementos estruturais", "126"],
  ["Serviços relacionados", "27"],
];

export function ProjetosPanel() {
  const [projetos, setProjetos] = useState(seed);
  const [phase, setPhase] = useState<Phase>("idle");
  const [fileName, setFileName] = useState("");
  const [drag, setDrag] = useState(false);
  const [review, setReview] = useState(false);
  const [values, setValues] = useState(identificadas.map(([, v]) => v));
  const inputRef = useRef<HTMLInputElement>(null);

  const simulate = (name: string) => {
    setFileName(name);
    setReview(false);
    setPhase("enviando");
    setTimeout(() => setPhase("analisando"), 900);
    setTimeout(() => {
      setPhase("processado");
      setProjetos((p) => [...p, { id: `novo-${Date.now()}`, nome: "Projeto complementar", arquivo: name, tamanho: "7,3 MB", status: "Processado", data: "02/12/2026" }]);
      toast.success("Projeto processado.", { description: "Informações identificadas e prontas para revisão." });
    }, 2400);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold">Projetos da obra</h2>
        <p className="text-sm text-muted-foreground">Adicione os projetos que servirão como base para o planejamento da execução.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {projetos.map((p, i) => (
          <Reveal key={p.id} delay={i * 0.05}>
            <div className="surface surface-hover flex h-full flex-col p-5">
              <div className="mb-4 flex items-start justify-between">
                <span className="grid size-10 place-items-center rounded-xl bg-concrete"><FileText className="size-5" strokeWidth={1.75} /></span>
                <StatusBadge status={p.status} />
              </div>
              <h3 className="font-display text-lg font-bold leading-tight">{p.nome}</h3>
              <p className="mt-1 truncate text-xs text-muted-foreground" title={p.arquivo}>{p.arquivo}</p>
              <p className="mt-auto pt-3 text-[11px] text-muted-foreground">{p.tamanho} · enviado em {p.data}</p>
            </div>
          </Reveal>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
        <div
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; simulate(f?.name ?? "projeto_complementar.dwg"); }}
          className={cn("surface flex min-h-[260px] flex-col items-center justify-center border-dashed p-8 text-center transition-colors", drag && "border-primary bg-primary/[0.04]")}
        >
          <input ref={inputRef} type="file" accept=".pdf,.dwg,.ifc" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) simulate(f.name); }} />
          <AnimatePresence mode="wait">
            {phase === "idle" || phase === "processado" ? (
              <motion.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center">
                <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary"><UploadCloud className="size-6" strokeWidth={1.75} /></span>
                <p className="font-display text-xl font-bold">Arraste um projeto aqui</p>
                <p className="my-2 text-xs uppercase tracking-wider text-muted-foreground">ou</p>
                <Button variant="outline" className="rounded-xl" onClick={() => inputRef.current?.click()}>Selecionar arquivo</Button>
                <div className="mt-5 flex gap-2">
                  {["PDF", "DWG", "IFC"].map((t) => <span key={t} className="rounded-md border border-line px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">{t}</span>)}
                </div>
              </motion.div>
            ) : (
              <motion.div key="busy" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="w-full max-w-xs">
                <p className="mb-4 truncate text-sm font-medium">{fileName}</p>
                <Step label="Enviando projeto..." state={phase === "enviando" ? "active" : "done"} />
                <Step label="Analisando informações..." state={phase === "analisando" ? "active" : "pending"} />
                <Step label="Projeto processado." state="pending" />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <AnimatePresence>
          {phase === "processado" && (
            <motion.div initial={{ opacity: 0, scale: 0.98, y: 8 }} animate={{ opacity: 1, scale: 1, y: 0 }} className="surface p-6">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">Informações identificadas</p>
                  <p className="text-sm text-muted-foreground">Extraídas de {fileName}. Você pode revisar e ajustar manualmente.</p>
                </div>
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-success/10 text-success"><Check className="size-4" /></span>
              </div>
              <div className="divide-y divide-line">
                {identificadas.map(([label], i) => (
                  <div key={label} className="flex items-center justify-between gap-4 py-3">
                    <span className="text-sm text-muted-foreground">{label}</span>
                    {review ? (
                      <Input value={values[i]} onChange={(e) => setValues(values.map((v, j) => (j === i ? e.target.value : v)))} className="h-9 w-32 rounded-lg text-right font-display text-lg font-bold" />
                    ) : (
                      <span className="font-display text-2xl font-bold tabular-nums">{values[i]}</span>
                    )}
                  </div>
                ))}
              </div>
              <div className="mt-5 flex gap-2">
                {review ? (
                  <Button className="rounded-xl" onClick={() => { setReview(false); toast.success("Informações revisadas e salvas."); }}>Salvar revisão</Button>
                ) : (
                  <Button variant="outline" className="rounded-xl" onClick={() => setReview(true)}><Pencil /> Revisar informações</Button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function Step({ label, state }: { label: string; state: "pending" | "active" | "done" }) {
  return (
    <div className="flex items-center gap-3 py-2 text-sm">
      <span className={cn("grid size-6 place-items-center rounded-full", state === "done" ? "bg-success/10 text-success" : state === "active" ? "bg-primary/10 text-primary" : "bg-concrete text-muted-foreground")}>
        {state === "done" ? <Check className="size-3.5" /> : state === "active" ? <Loader2 className="size-3.5 animate-spin" /> : <span className="size-1.5 rounded-full bg-current" />}
      </span>
      <span className={cn(state === "pending" && "text-muted-foreground")}>{label}</span>
    </div>
  );
}
