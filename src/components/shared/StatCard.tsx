import type { ReactNode } from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import { useCountUp } from "@/hooks/use-count-up";
import { ProgressBar } from "./ProgressBar";

interface StatCardProps {
  label: string;
  value?: string;
  numericValue?: number;
  format?: (v: number) => string;
  hint?: ReactNode;
  icon?: ReactNode;
  progress?: number;
  tone?: "default" | "primary";
  delay?: number;
  className?: string;
}

export function StatCard({ label, value, numericValue, format, hint, icon, progress, tone = "default", delay = 0, className }: StatCardProps) {
  const counted = useCountUp(numericValue ?? 0, 1000, numericValue !== undefined);
  const display = numericValue !== undefined ? (format ? format(counted) : Math.round(counted).toString()) : value;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay, ease: "easeOut" }}
      className={cn("surface surface-hover flex flex-col gap-3 p-5", tone === "primary" && "bg-graphite text-primary-foreground border-transparent", className)}
    >
      <div className="flex items-center justify-between">
        <p className={cn("text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground", tone === "primary" && "text-primary-foreground/60")}>{label}</p>
        {icon && <span className={cn("text-muted-foreground", tone === "primary" && "text-primary")}>{icon}</span>}
      </div>
      <p className={cn("kpi text-3xl md:text-[34px]", tone === "primary" ? "text-primary-foreground" : "text-foreground")}>{display}</p>
      {progress !== undefined && <ProgressBar value={progress} />}
      {hint && <div className={cn("text-xs text-muted-foreground", tone === "primary" && "text-primary-foreground/60")}>{hint}</div>}
    </motion.div>
  );
}
