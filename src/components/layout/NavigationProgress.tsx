import { useEffect, useRef, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { AnimatePresence, motion } from "motion/react";

export function NavigationProgress() {
  const isLoading = useRouterState({
    select: (s) => s.isLoading || s.status === "pending",
  });
  const [visible, setVisible] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (isLoading) {
      // Only show if the navigation takes a noticeable moment.
      timer.current = setTimeout(() => setVisible(true), 120);
    } else {
      if (timer.current) clearTimeout(timer.current);
      // Let the bar finish before hiding.
      const hide = setTimeout(() => setVisible(false), 250);
      return () => clearTimeout(hide);
    }
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [isLoading]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="nav-progress"
          className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px] overflow-hidden"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
        >
          <motion.div
            className="h-full w-1/3 rounded-r-full bg-primary shadow-[0_0_12px_rgba(253,89,2,0.55)]"
            initial={{ x: "-100%" }}
            animate={{ x: isLoading ? "150%" : "300%" }}
            transition={
              isLoading
                ? { duration: 0.9, repeat: Infinity, ease: "easeInOut" }
                : { duration: 0.25, ease: "easeOut" }
            }
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
