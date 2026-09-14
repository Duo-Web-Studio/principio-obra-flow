import { formatBRL } from "@/data/mock";

export interface BreakdownRow {
  id: string;
  label: string;
  value: number;
  count?: number;
  onClick?: () => void;
}

export function SectorBreakdown({ rows, title }: { rows: BreakdownRow[]; title: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="surface p-5">
      <p className="mb-4 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">{title}</p>
      <div className="space-y-3">
        {rows.map((r) => {
          const content = (
            <>
              <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                <span className="font-medium">{r.label}</span>
                <span className="tabular-nums font-semibold">{formatBRL(r.value)}</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-concrete">
                <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(r.value / max) * 100}%` }} />
              </div>
              {r.count !== undefined && <p className="mt-1 text-xs text-muted-foreground">{r.count} lançamentos</p>}
            </>
          );
          return r.onClick ? (
            <button key={r.id} onClick={r.onClick} className="block w-full text-left transition-opacity hover:opacity-80">{content}</button>
          ) : (
            <div key={r.id}>{content}</div>
          );
        })}
        {rows.length === 0 && <p className="text-sm text-muted-foreground">Sem lançamentos no período.</p>}
      </div>
    </div>
  );
}
