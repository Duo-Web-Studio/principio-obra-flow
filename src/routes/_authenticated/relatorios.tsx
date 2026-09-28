import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Download, Eye, FileText } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Reveal } from "@/components/shared/Reveal";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { relatorios, acompanhamentoEtapas } from "@/data/mock";

export const Route = createFileRoute("/_authenticated/relatorios")({
  head: () => ({
    meta: [
      { title: "Relatórios — Princípio" },
      { name: "description", content: "Relatórios de andamento, materiais, compras e financeiro da obra." },
      { property: "og:title", content: "Relatórios — Princípio" },
      { property: "og:description", content: "Relatórios de andamento, materiais, compras e financeiro." },
    ],
  }),
  component: Page,
});

function Page() {
  const [open, setOpen] = useState<(typeof relatorios)[number] | null>(null);
  const [loading, setLoading] = useState(false);

  const visualizar = (r: (typeof relatorios)[number]) => {
    setOpen(r);
    setLoading(true);
    setTimeout(() => setLoading(false), 700);
  };

  const exportar = (r: (typeof relatorios)[number]) => {
    toast.promise(new Promise((res) => setTimeout(res, 1200)), {
      loading: `Gerando ${r.titulo.toLowerCase()}...`,
      success: "PDF gerado. O download começará em instantes.",
      error: "Não foi possível gerar o PDF.",
    });
  };

  return (
    <div>
      <PageHeader title="Relatórios" description="Relatórios consolidados do Residencial Aurora, prontos para compartilhar com a diretoria e o cliente." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {relatorios.map((r, i) => (
          <Reveal key={r.id} delay={i * 0.05}>
            <div className="surface surface-hover flex h-full flex-col p-5">
              <div className="mb-4 grid size-10 place-items-center rounded-xl bg-concrete text-foreground">
                <FileText className="size-5" strokeWidth={1.75} />
              </div>
              <h3 className="font-display text-xl font-bold leading-tight">{r.titulo}</h3>
              <p className="mt-1.5 flex-1 text-sm text-muted-foreground">{r.descricao}</p>
              <p className="mt-3 text-[11px] text-muted-foreground">Atualizado {r.atualizado}</p>
              <div className="mt-4 flex gap-2">
                <Button variant="outline" className="flex-1 rounded-xl" onClick={() => visualizar(r)}>
                  <Eye /> Visualizar
                </Button>
                <Button className="flex-1 rounded-xl" onClick={() => exportar(r)}>
                  <Download /> Exportar PDF
                </Button>
              </div>
            </div>
          </Reveal>
        ))}
      </div>

      <Sheet open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          <SheetHeader>
            <SheetTitle className="font-display text-2xl">{open?.titulo}</SheetTitle>
            <SheetDescription>Residencial Aurora · Rio Verde - GO · Prévia</SheetDescription>
          </SheetHeader>
          <div className="mt-6 space-y-5">
            {loading ? (
              <>
                <Skeleton className="h-24 rounded-2xl" />
                <Skeleton className="h-6 w-2/3 rounded-lg" />
                <Skeleton className="h-40 rounded-2xl" />
              </>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-3">
                  {[["Progresso", "32%"], ["Previsto", "34%"], ["Desvio", "-2%"]].map(([l, v]) => (
                    <div key={l} className="rounded-2xl border border-line p-4">
                      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{l}</p>
                      <p className="kpi mt-1 text-2xl">{v}</p>
                    </div>
                  ))}
                </div>
                <div className="rounded-2xl border border-line p-4">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Etapas em execução</p>
                  <div className="space-y-3">
                    {acompanhamentoEtapas.map((e) => (
                      <div key={e.nome}>
                        <div className="mb-1 flex justify-between text-sm"><span>{e.nome}</span><span className="tabular-nums text-muted-foreground">{e.realizado}% / {e.previsto}%</span></div>
                        <ProgressBar value={e.realizado} />
                      </div>
                    ))}
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">Gerado automaticamente pela plataforma Princípio com base nos dados de planejamento e execução da obra.</p>
              </>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
