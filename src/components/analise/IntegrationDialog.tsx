import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { analysisService } from "@/lib/analysis-service";
import { useAnalysis } from "@/lib/analysis-store";

const TARGETS = ["Quantitativo da obra", "Planejamento", "Cronograma", "Compras", "Previsão de materiais"];

export function IntegrationDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { analysis, setIntegrated } = useAnalysis();
  const [selected, setSelected] = useState<string[]>(TARGETS);
  const [loading, setLoading] = useState(false);

  const toggle = (t: string) => setSelected((p) => (p.includes(t) ? p.filter((i) => i !== t) : [...p, t]));

  const confirmar = async () => {
    setLoading(true);
    await analysisService.integrate(analysis.id, selected);
    setIntegrated(selected);
    setLoading(false);
    onOpenChange(false);
    toast.success(`Dados aprovados enviados para ${selected.length} módulos da obra.`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-bold tracking-tight">Enviar dados para a obra</DialogTitle>
          <DialogDescription>Utilizar dados aprovados em:</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          {TARGETS.map((t) => (
            <label key={t} className="flex cursor-pointer items-center gap-3 rounded-xl border border-line px-3 py-3 text-sm transition-colors hover:bg-concrete/50">
              <Checkbox checked={selected.includes(t)} onCheckedChange={() => toggle(t)} />
              {t}
            </label>
          ))}
        </div>
        <Button className="mt-2 w-full rounded-xl" onClick={confirmar} disabled={loading || selected.length === 0}>
          {loading ? "Enviando..." : "Confirmar integração"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
