import { useRef, useState } from "react";
import { motion } from "motion/react";
import { FileText, Ruler, UploadCloud } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface FileUploadProps {
  onFiles: (files: File[]) => void;
  onUseDemo?: () => void;
}

export function FileUpload({ onFiles, onUseDemo }: FileUploadProps) {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handle = (list: FileList | null) => {
    if (!list) return;
    const files = Array.from(list).filter((f) => /\.(pdf|dwg)$/i.test(f.name));
    if (files.length) onFiles(files);
  };

  return (
    <div className="space-y-4">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handle(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border bg-card px-6 py-14 text-center transition-colors",
          dragging && "border-primary bg-primary/5",
        )}
      >
        <div className={cn("grid size-14 place-items-center rounded-2xl bg-concrete transition-colors", dragging && "bg-primary/10")}>
          <UploadCloud className={cn("size-7 text-muted-foreground", dragging && "text-primary")} strokeWidth={1.5} />
        </div>
        <h3 className="mt-4 font-display text-xl font-bold tracking-tight">Adicionar projetos da obra</h3>
        <p className="mt-1 max-w-md text-sm text-muted-foreground">
          Envie os arquivos que serão interpretados pela Inteligência Artificial. Arraste e solte aqui ou selecione no computador.
        </p>
        <p className="mt-3 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">Formatos aceitos: PDF e DWG</p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <Button type="button" className="rounded-xl" onClick={(e) => { e.stopPropagation(); inputRef.current?.click(); }}>
            Selecionar arquivos
          </Button>
          {onUseDemo && (
            <Button
              type="button"
              variant="outline"
              className="rounded-xl"
              onClick={(e) => {
                e.stopPropagation();
                onUseDemo();
              }}
            >
              Usar os 8 projetos da obra
            </Button>
          )}
        </div>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".pdf,.dwg"
          className="hidden"
          onChange={(e) => {
            handle(e.target.files);
            e.target.value = "";
          }}
        />
      </motion.div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="surface p-4">
          <div className="flex items-center gap-2">
            <FileText className="size-4 text-primary" strokeWidth={1.75} />
            <h4 className="font-display text-base font-bold tracking-tight">PDF · Interpretação visual e documental</h4>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            Plantas, textos, cotas, escalas, legendas, tabelas, símbolos, chamadas, cortes, fachadas, detalhes construtivos, memoriais e
            especificações.
          </p>
        </div>
        <div className="surface p-4">
          <div className="flex items-center gap-2">
            <Ruler className="size-4 text-primary" strokeWidth={1.75} />
            <h4 className="font-display text-base font-bold tracking-tight">DWG · Interpretação da geometria CAD</h4>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            Layers, linhas, polilinhas, arcos, blocos, atributos, textos, cotas, hachuras, coordenadas, áreas, perímetros, comprimentos e
            unidades — não é convertido em imagem.
          </p>
        </div>
      </div>
    </div>
  );
}
