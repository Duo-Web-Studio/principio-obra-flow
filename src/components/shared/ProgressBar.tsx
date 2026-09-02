import { motion } from "motion/react";
import { cn } from "@/lib/utils";

interface ProgressBarProps {
  value: number;
  className?: string;
  size?: "sm" | "md" | "lg";
  tone?: "primary" | "neutral" | "success";
  animated?: boolean;
}

export function ProgressBar({ value, className, size = "md", tone = "primary", animated = true }: ProgressBarProps) {
  const h = size === "sm" ? "h-1" : size === "lg" ? "h-2.5" : "h-1.5";
  const color = tone === "primary" ? "bg-primary" : tone === "success" ? "bg-success" : "bg-structural";
  return (
    <div className={cn("w-full overflow-hidden rounded-full bg-concrete", h, className)} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <motion.div
        className={cn("h-full rounded-full", color)}
        initial={animated ? { width: 0 } : false}
        animate={{ width: `${Math.min(100, Math.max(0, value))}%` }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1], delay: 0.1 }}
      />
    </div>
  );
}
