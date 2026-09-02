import { motion } from "motion/react";
import type { MaterialEtapa } from "@/data/mock";
import { cn } from "@/lib/utils";

export function MaterialTable({ rows, reveal = false, className }: { rows: MaterialEtapa[]; reveal?: boolean; className?: string }) {
  return (
    <div className={cn("overflow-hidden rounded-2xl border border-line", className)}>
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-concrete/70 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <th className="px-4 py-3 font-semibold">Material</th>
            <th className="px-4 py-3 font-semibold">Quantidade prevista</th>
            <th className="px-4 py-3 font-semibold">Disponível</th>
            <th className="px-4 py-3 font-semibold">Necessidade</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r, i) => (
            <motion.tr
              key={r.material}
              initial={reveal ? { opacity: 0, x: -6 } : false}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 + i * 0.08 }}
              className="bg-card transition-colors hover:bg-concrete/40"
            >
              <td className="px-4 py-3 font-medium text-foreground">{r.material}</td>
              <td className="px-4 py-3 tabular-nums text-foreground">{r.previsto}</td>
              <td className="px-4 py-3 tabular-nums text-muted-foreground">{r.disponivel}</td>
              <td className="px-4 py-3">
                <span className="inline-flex items-center rounded-lg bg-primary/10 px-2 py-1 font-display text-base font-bold tabular-nums text-primary">
                  {r.necessidade}
                </span>
              </td>
            </motion.tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
