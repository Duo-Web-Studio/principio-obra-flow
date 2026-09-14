import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { Download, ExternalLink, FileText, Ruler } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ConfidenceBadge } from "./ConfidenceBadge";
import { AnalysisStatusBadge } from "./AnalysisStatusBadge";
import { useAnalysis } from "@/lib/analysis-store";
import type { AnalysisDocument } from "@/types/analysis";

interface Props {
  document: AnalysisDocument | null;
  onOpenChange: (open: boolean) => void;
}

const OpenDocumentContext = createContext<((documentId: string) => void) | null>(null);

/** Permite que qualquer origem exibida na análise abra o documento correspondente. */
export function useOpenDocument() {
  return useContext(OpenDocumentContext);
}

export function DocumentViewerProvider({ children }: { children: ReactNode }) {
  const { analysis } = useAnalysis();
  const [doc, setDoc] = useState<AnalysisDocument | null>(null);
  const open = useCallback(
    (documentId: string) => setDoc(analysis.documents.find((d) => d.id === documentId) ?? null),
    [analysis.documents],
  );
  const value = useMemo(() => open, [open]);
  return (
    <OpenDocumentContext.Provider value={value}>
      {children}
      <DocumentViewer document={doc} onOpenChange={(o) => !o && setDoc(null)} />
    </OpenDocumentContext.Provider>
  );
}

function Info({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-line bg-concrete/40 px-3 py-2">
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
      <p className="mt-0.5 truncate text-sm font-medium text-foreground">{value}</p>
    </div>
  );
}

export function DocumentViewer({ document: doc, onOpenChange }: Props) {
  const { materials, services, elements } = useAnalysis();
  if (!doc) return null;

  const usa = (sources: { documentId: string }[]) => sources.some((s) => s.documentId === doc.id);
  const mats = materials.filter((m) => usa(m.sources));
  const servs = services.filter((s) => usa(s.sources));
  const elems = elements.filter((e) => usa(e.sources));
  const Icon = doc.type === "DWG" ? Ruler : FileText;

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-6xl overflow-y-auto rounded-2xl scrollbar-thin">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-left font-display text-xl tracking-tight">
            <Icon className="size-5 text-primary" strokeWidth={1.75} /> {doc.name}
          </DialogTitle>
        </DialogHeader>

        <div className="grid gap-5 lg:grid-cols-[1.45fr_1fr]">
          <div>
            {doc.fileUrl ? (
              <>
                <iframe
                  src={doc.fileUrl}
                  title={`Documento ${doc.name}`}
                  className="h-[62vh] w-full rounded-2xl border border-line bg-concrete/40"
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button asChild variant="outline" className="rounded-xl">
                    <a href={doc.fileUrl} target="_blank" rel="noreferrer">
                      <ExternalLink className="mr-2 size-4" /> Abrir em nova aba
                    </a>
                  </Button>
                  <Button asChild className="rounded-xl">
                    <a href={doc.fileUrl} download={doc.name}>
                      <Download className="mr-2 size-4" /> Baixar documento
                    </a>
                  </Button>
                </div>
              </>
            ) : (
              <div className="grid h-[62vh] place-items-center rounded-2xl border border-dashed border-line bg-concrete/40 p-6 text-center">
                <div>
                  <Icon className="mx-auto size-8 text-muted-foreground" strokeWidth={1.5} />
                  <p className="mt-3 text-sm font-medium text-foreground">
                    {doc.type === "DWG" ? "Arquivo CAD (DWG)" : "Pré-visualização indisponível"}
                  </p>
                  <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
                    {doc.type === "DWG"
                      ? "Arquivos DWG são interpretados por layers e entidades CAD, sem visualização direta no navegador. Abaixo estão os dados extraídos deste arquivo."
                      : "Este documento de demonstração não possui arquivo anexado. Em uma análise real, o arquivo enviado aparece aqui."}
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <Info label="Tipo" value={doc.type} />
              <Info label="Tamanho" value={doc.size} />
              <Info label="Disciplina" value={doc.discipline} />
              <Info label="Revisão" value={doc.revision} />
              <Info label={doc.type === "DWG" ? "Layers" : "Páginas"} value={doc.type === "DWG" ? (doc.layers?.length ?? 0) : (doc.pages ?? 0)} />
              <Info label="Elementos" value={doc.elementsFound} />
            </div>

            <div className="flex items-center gap-2">
              <AnalysisStatusBadge status={doc.status} />
              {doc.previousRevision && (
                <span className="text-xs text-muted-foreground">Revisão anterior: {doc.previousRevision}</span>
              )}
            </div>

            {doc.layers && doc.layers.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Layers interpretados</p>
                <div className="flex flex-wrap gap-1.5">
                  {doc.layers.map((l) => (
                    <span key={l} className="rounded-lg border border-line bg-concrete/60 px-2 py-1 text-[11px] font-medium">
                      {l}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                O que a IA extraiu deste documento
              </p>
              <div className="max-h-[26vh] space-y-2 overflow-y-auto pr-1 scrollbar-thin">
                {[...elems.map((e) => ({ id: e.id, nome: `${e.code} — ${e.type}`, extra: e.dimensionLabel, conf: e.confidence })),
                  ...mats.map((m) => ({ id: m.id, nome: m.material, extra: `${m.quantity.toLocaleString("pt-BR")} ${m.unit}`, conf: m.confidence })),
                  ...servs.map((s) => ({ id: s.id, nome: s.service, extra: `${s.quantity.toLocaleString("pt-BR")} ${s.unit}`, conf: s.confidence }))].map((r) => (
                  <div key={r.id} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-card px-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{r.nome}</p>
                      <p className="text-xs text-muted-foreground">{r.extra}</p>
                    </div>
                    <ConfidenceBadge value={r.conf} />
                  </div>
                ))}
                {elems.length + mats.length + servs.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    Nenhum quantitativo foi vinculado diretamente a este documento nesta análise.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
