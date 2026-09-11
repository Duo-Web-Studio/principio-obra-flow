import { Calculator, Check, Eye, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  onApprove?: (() => void) | undefined;
  onEdit?: (() => void) | undefined;
  onMemory?: (() => void) | undefined;
  onSource?: (() => void) | undefined;
  approved?: boolean | undefined;
  compact?: boolean | undefined;
}

export function ReviewActions({ onApprove, onEdit, onMemory, onSource, approved, compact = true }: Props) {
  return (
    <div className="flex items-center justify-end gap-1">
      {onMemory && (
        <Button variant="ghost" size="sm" className="h-8 rounded-lg px-2" onClick={onMemory} aria-label="Ver memória de cálculo">
          <Calculator className="size-4" />
          {!compact && <span className="ml-1.5">Memória</span>}
        </Button>
      )}
      {onSource && (
        <Button variant="ghost" size="sm" className="h-8 rounded-lg px-2" onClick={onSource} aria-label="Ver origem">
          <Eye className="size-4" />
          {!compact && <span className="ml-1.5">Ver origem</span>}
        </Button>
      )}
      {onEdit && (
        <Button variant="ghost" size="sm" className="h-8 rounded-lg px-2" onClick={onEdit} aria-label="Editar valor">
          <Pencil className="size-4" />
        </Button>
      )}
      {onApprove && (
        <Button
          variant={approved ? "ghost" : "outline"}
          size="sm"
          className="h-8 rounded-lg px-2"
          onClick={onApprove}
          disabled={approved}
          aria-label="Aprovar quantitativo"
        >
          <Check className={approved ? "size-4 text-success" : "size-4"} />
        </Button>
      )}
    </div>
  );
}
