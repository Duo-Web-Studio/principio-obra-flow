import type { ReactNode } from "react";
import { useRouterState } from "@tanstack/react-router";
import { AnimatePresence, motion } from "motion/react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { DemoProvider } from "@/lib/demo-store";
import { ComprasProvider } from "@/lib/compras-store";
import { Sidebar, MobileNav } from "./Sidebar";
import { Header } from "./Header";
import { GlobalSearch } from "./GlobalSearch";
import { NavigationProgress } from "./NavigationProgress";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    <DemoProvider>
      <ComprasProvider>
        <TooltipProvider delayDuration={200}>
          <div className="flex min-h-screen bg-background">
            <Sidebar />
            <div className="flex min-w-0 flex-1 flex-col">
              <Header />
              <main className="relative flex-1 px-4 pb-24 pt-6 md:px-8 md:pb-10">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.div
                    key={pathname}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.25, ease: [0.25, 0.46, 0.45, 0.94] }}
                    className="mx-auto w-full max-w-[1400px]"
                  >
                    {children}
                  </motion.div>
                </AnimatePresence>
              </main>
            </div>
            <MobileNav />
          </div>
          <NavigationProgress />
          <GlobalSearch />
          <Toaster position="bottom-right" richColors closeButton />
        </TooltipProvider>
      </ComprasProvider>
    </DemoProvider>
  );
}
