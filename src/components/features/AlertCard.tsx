import { Link } from "@tanstack/react-router";
import { ArrowRight, TriangleAlert } from "lucide-react";
import { motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { materiaisAlvenaria2 } from "@/data/mock";

export function AlertCard() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.25 }}
      className="surface overflow-hidden"
    >
      <div className="flex items-center gap-3 border-b border-line bg-primary/[0.04] px-5 py-4">
        <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
          <TriangleAlert className="size-4" strokeWidth={2} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">Atenção</p>
          <Link
            to="/obras/$id/etapas/$etapaId/$servicoId"
            params={{ id: "residencial-aurora", etapaId: "alvenaria", servicoId: "alv-2" }}
            className="font-display text-lg font-bold leading-tight text-foreground hover:underline"
          >
            Alvenaria do 2º pavimento inicia em 6 dias.
          </Link>
        </div>
      </div>

      <div className="grid gap-0 divide-y divide-line md:grid-cols-3 md:divide-x md:divide-y-0">
        <Col title="Materiais necessários" values={materiaisAlvenaria2.map((m) => [m.previsto, m.material])} />
        <Col title="Em estoque" values={materiaisAlvenaria2.map((m) => [m.disponivel, m.material])} muted />
        <Col title="Necessidade de compra" values={materiaisAlvenaria2.map((m) => [m.necessidade, m.material])} highlight />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-4">
        <p className="text-sm text-muted-foreground">
          O sistema comparou o quantitativo da etapa com o estoque atual do canteiro.
        </p>
        <Button asChild className="rounded-xl">
          <Link to="/obras/$id/etapas/$etapaId/$servicoId" params={{ id: "residencial-aurora", etapaId: "alvenaria", servicoId: "alv-2" }} search={{ tab: "materiais" }}>
            Planejar compra <ArrowRight />
          </Link>
        </Button>
      </div>
    </motion.div>
  );
}

function Col({ title, values, muted, highlight }: { title: string; values: [string, string][]; muted?: boolean; highlight?: boolean }) {
  return (
    <div className="px-5 py-4">
      <p className={`mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] ${highlight ? "text-primary" : "text-muted-foreground"}`}>{title}</p>
      <ul className="space-y-2">
        {values.map(([v, label]) => (
          <li key={label} className="flex items-baseline justify-between gap-3">
            <span className={`font-display text-lg font-bold tabular-nums leading-none ${highlight ? "text-primary" : muted ? "text-muted-foreground" : "text-foreground"}`}>{v}</span>
            <span className="truncate text-xs text-muted-foreground">{label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
