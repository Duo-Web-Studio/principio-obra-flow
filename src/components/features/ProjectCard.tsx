import { Link } from "@tanstack/react-router";
import { CalendarDays, MapPin, UserRound } from "lucide-react";
import { motion } from "motion/react";
import type { Obra } from "@/data/mock";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ProgressBar } from "@/components/shared/ProgressBar";

export function ProjectCard({ obra, delay = 0 }: { obra: Obra; delay?: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay }}>
      <Link to="/obras/$id" params={{ id: obra.id }} className="surface surface-hover group block overflow-hidden">
        <div className="relative aspect-[16/9] overflow-hidden bg-concrete">
          <img
            src={obra.imagem}
            alt={`Foto da obra ${obra.nome}`}
            width={1024}
            height={640}
            loading="lazy"
            className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
          <div className="absolute left-3 top-3">
            <StatusBadge status={obra.status} className="bg-card/90 backdrop-blur" />
          </div>
          <div className="absolute bottom-3 right-3 rounded-xl bg-card/90 px-2.5 py-1.5 backdrop-blur">
            <span className="kpi text-2xl text-foreground">{obra.progresso}%</span>
          </div>
        </div>
        <div className="p-5">
          <h3 className="font-display text-xl font-bold leading-tight">{obra.nome}</h3>
          <p className="mt-0.5 flex items-center gap-1 text-sm text-muted-foreground"><MapPin className="size-3.5" />{obra.local}</p>
          <ProgressBar value={obra.progresso} className="mt-4" />
          <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
            <div className="flex items-center gap-1.5 text-muted-foreground"><CalendarDays className="size-3.5" /><span>Entrega {obra.previsao}</span></div>
            <div className="flex items-center gap-1.5 truncate text-muted-foreground"><UserRound className="size-3.5 shrink-0" /><span className="truncate">{obra.responsavel}</span></div>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
