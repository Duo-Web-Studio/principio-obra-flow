import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ConfidenceBadge } from "./ConfidenceBadge";
import { AnalysisStatusBadge } from "./AnalysisStatusBadge";
import { SourceList } from "./SourceReference";
import type { ConstructiveElement } from "@/types/analysis";

interface Props {
  element: ConstructiveElement | null;
  onOpenChange: (open: boolean) => void;
}

/** Visualização simulada da planta com o elemento selecionado destacado. */
function PlanPreview({ element }: { element: ConstructiveElement }) {
  return (
    <div className="relative h-full min-h-[320px] w-full overflow-hidden rounded-2xl border border-line bg-concrete/50">
      <svg viewBox="0 0 400 300" className="h-full w-full" role="img" aria-label={`Planta com o elemento ${element.code} destacado`}>
        <defs>
          <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="currentColor" strokeWidth="0.5" className="text-border/50" />
          </pattern>
        </defs>
        <rect width="400" height="300" fill="url(#grid)" />
        <g stroke="currentColor" className="text-structural" strokeWidth="4" fill="none">
          <rect x="40" y="40" width="320" height="220" />
          <line x1="200" y1="40" x2="200" y2="160" />
          <line x1="200" y1="160" x2="360" y2="160" />
          <line x1="40" y1="200" x2="200" y2="200" />
        </g>
        {/* Elemento destacado */}
        <line x1="40" y1="160" x2="200" y2="160" stroke="currentColor" strokeWidth="8" className="text-primary" strokeLinecap="square" />
        <circle cx="120" cy="160" r="26" className="fill-primary/10 stroke-primary" strokeWidth="1.5" />
        <text x="120" y="146" textAnchor="middle" className="fill-primary text-[11px] font-semibold">
          {element.code}
        </text>
        <text x="120" y="186" textAnchor="middle" className="fill-muted-foreground text-[10px]">
          {element.dimensionLabel}
        </text>
        <text x="90" y="70" className="fill-muted-foreground text-[10px]">
          {element.room} · {element.floor}
        </text>
      </svg>
      <span className="absolute bottom-3 left-3 rounded-lg bg-card/90 px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
        Visualização simulada da prancha
      </span>
    </div>
  );
}

export function ProjectViewer({ element, onOpenChange }: Props) {
  return (
    <Dialog open={!!element} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl rounded-2xl">
        {element && (
          <>
            <DialogHeader>
              <DialogTitle className="font-display text-2xl font-bold tracking-tight">
                {element.type} {element.code}
              </DialogTitle>
            </DialogHeader>
            <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
              <PlanPreview element={element} />
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 text-sm">
                  {element.dimensions.comprimento !== undefined && (
                    <Info label="Comprimento" value={`${element.dimensions.comprimento.toFixed(2).replace(".", ",")} m`} />
                  )}
                  {element.dimensions.altura !== undefined && <Info label="Altura" value={`${element.dimensions.altura.toFixed(2).replace(".", ",")} m`} />}
                  {element.dimensions.espessura !== undefined && (
                    <Info label="Espessura" value={`${element.dimensions.espessura.toFixed(2).replace(".", ",")} m`} />
                  )}
                  {element.dimensions.areaLiquida !== undefined && (
                    <Info label="Área líquida" value={`${element.dimensions.areaLiquida.toFixed(2).replace(".", ",")} m²`} />
                  )}
                  {element.dimensions.area !== undefined && element.dimensions.areaLiquida === undefined && (
                    <Info label="Área" value={`${element.dimensions.area.toFixed(2).replace(".", ",")} m²`} />
                  )}
                  {element.dimensions.volume !== undefined && <Info label="Volume" value={`${element.dimensions.volume.toFixed(3).replace(".", ",")} m³`} />}
                  <Info label="Pavimento" value={element.floor} />
                  <Info label="Ambiente" value={element.room} />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <ConfidenceBadge value={element.confidence} />
                  <AnalysisStatusBadge status={element.status} />
                </div>
                <div>
                  <h4 className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Rastreabilidade</h4>
                  <div className="grid gap-2">
                    <SourceList sources={element.sources} className="sm:grid-cols-1" />
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line bg-concrete/40 px-3 py-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="font-display text-lg font-bold tabular-nums leading-tight">{value}</p>
    </div>
  );
}
