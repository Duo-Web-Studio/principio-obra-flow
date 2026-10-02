import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import { Building2, CalendarDays, MapPin, Plus, UserRound } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { ObraFormDialog } from "@/components/obras/ObraFormDialog";
import { fmtDate, obrasQuery, type ObraView } from "@/lib/obras-api";
import { useSession } from "./route";

export const Route = createFileRoute("/_authenticated/obras/")({
  head: () => ({
    meta: [
      { title: "Obras — Princípio Gestão de Obras" },
      { name: "description", content: "Todas as obras da Princípio Construtora com progresso, prazo e responsável." },
      { property: "og:title", content: "Obras — Princípio" },
      { property: "og:description", content: "Portfólio de obras em andamento e concluídas." },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(obrasQuery),
  errorComponent: ({ error }) => <div role="alert" className="surface p-6 text-sm">{error instanceof Error ? error.message : "Erro inesperado"}</div>,
  notFoundComponent: () => <div className="surface p-6 text-sm">Nada encontrado.</div>,
  component: Page,
});

function Page() {
  const { data: obras } = useSuspenseQuery(obrasQuery);
  const isAdmin = useSession().role === "admin";
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [showArch, setShowArch] = useState(false);
  const list = obras.filter((o) => showArch || !o.arquivada);
  const archived = obras.filter((o) => o.arquivada).length;

  return (
    <div>
      <PageHeader
        title="Obras"
        description="Portfólio de obras da Princípio Construtora."
        actions={isAdmin && <Button className="rounded-xl" onClick={() => setOpen(true)}><Plus /> Nova obra</Button>}
      />
      {archived > 0 && (
        <label className="mb-4 flex items-center gap-2 text-sm text-muted-foreground">
          <Switch checked={showArch} onCheckedChange={setShowArch} /> Mostrar arquivadas ({archived})
        </label>
      )}
      {!list.length ? (
        <div className="surface flex flex-col items-center gap-3 py-20 text-center">
          <Building2 className="size-8 text-muted-foreground" />
          <p className="font-display text-2xl font-bold">Nenhuma obra ainda</p>
          <p className="text-sm text-muted-foreground">Cadastre a primeira obra para começar a planejar etapas e cronograma.</p>
          {isAdmin && <Button className="mt-2 rounded-xl" onClick={() => setOpen(true)}><Plus /> Cadastrar primeira obra</Button>}
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((o, i) => <ObraCard key={o.id} obra={o} delay={i * 0.05} />)}
        </div>
      )}
      <ObraFormDialog open={open} onOpenChange={setOpen} onCreated={(id) => navigate({ to: "/obras/$id", params: { id } })} />
    </div>
  );
}

function ObraCard({ obra, delay }: { obra: ObraView; delay: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay }}>
      <Link to="/obras/$id" params={{ id: obra.id }} className="surface surface-hover group block overflow-hidden">
        <div className="relative aspect-[16/9] overflow-hidden bg-concrete">
          {obra.imagem ? (
            <img src={obra.imagem} alt={`Foto da obra ${obra.nome}`} loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
          ) : (
            <div className="grid size-full place-items-center"><Building2 className="size-10 text-muted-foreground/50" /></div>
          )}
          <div className="absolute left-3 top-3 flex gap-1.5">
            <StatusBadge status={obra.arquivada ? "Arquivada" : obra.status} className="bg-card/90 backdrop-blur" />
          </div>
          <div className="absolute bottom-3 right-3 rounded-xl bg-card/90 px-2.5 py-1.5 backdrop-blur">
            <span className="kpi text-2xl text-foreground">{obra.progresso}%</span>
          </div>
        </div>
        <div className="p-5">
          <h3 className="font-display text-xl font-bold leading-tight">{obra.nome}</h3>
          <p className="mt-0.5 flex items-center gap-1 text-sm text-muted-foreground"><MapPin className="size-3.5" />{obra.local || "—"}</p>
          <ProgressBar value={obra.progresso} className="mt-4" />
          <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
            <div className="flex items-center gap-1.5 text-muted-foreground"><CalendarDays className="size-3.5" /><span>Entrega {fmtDate(obra.previsao)}</span></div>
            <div className="flex items-center gap-1.5 truncate text-muted-foreground"><UserRound className="size-3.5 shrink-0" /><span className="truncate">{obra.responsavel || "—"}</span></div>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
