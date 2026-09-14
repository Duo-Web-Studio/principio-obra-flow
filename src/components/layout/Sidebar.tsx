import { Link, useRouterState } from "@tanstack/react-router";
import {
  BrainCircuit,
  Building2,
  CalendarRange,
  ChevronsLeft,
  ChevronsRight,
  FileBarChart2,
  LayoutDashboard,
  Layers3,
  Package,
  ReceiptText,
  Settings,
  ShoppingCart,
  Activity,
} from "lucide-react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import { useDemo } from "@/lib/demo-store";
import { currentUser } from "@/data/mock";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const nav = [
  { to: "/", label: "Visão Geral", icon: LayoutDashboard },
  { to: "/obras", label: "Obras", icon: Building2 },
  { to: "/cronograma", label: "Cronograma", icon: CalendarRange },
  { to: "/etapas", label: "Etapas", icon: Layers3 },
  { to: "/materiais", label: "Materiais", icon: Package },
  { to: "/compras", label: "Compras", icon: ShoppingCart },
  { to: "/compras-notas", label: "Notas Fiscais e Compras", icon: ReceiptText },
  { to: "/acompanhamento", label: "Acompanhamento", icon: Activity },
  { to: "/analise-ia", label: "Análise de Projetos IA", icon: BrainCircuit },
  { to: "/relatorios", label: "Relatórios", icon: FileBarChart2 },
] as const;

export function Sidebar() {
  const { sidebarCollapsed, toggleSidebar } = useDemo();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <motion.aside
      animate={{ width: sidebarCollapsed ? 76 : 248 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className="sticky top-0 hidden h-screen shrink-0 flex-col border-r border-line bg-sidebar md:flex"
    >
      <div className={cn("flex h-16 items-center gap-3 px-5", sidebarCollapsed && "justify-center px-0")}>
        <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-graphite">
          <span className="font-display text-lg font-extrabold leading-none text-primary-foreground">P</span>
        </div>
        {!sidebarCollapsed && (
          <span className="font-display text-xl font-extrabold tracking-[0.18em] text-foreground">PRINCÍPIO</span>
        )}
      </div>

      <nav className="mt-2 flex flex-1 flex-col gap-1 px-3">
        {nav.map((item) => {
          const active = item.to === "/" ? pathname === "/" : (pathname === item.to || pathname.startsWith(`${item.to}/`));
          const link = (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                "group relative flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium text-sidebar-foreground transition-colors duration-200 hover:bg-sidebar-accent",
                active && "bg-sidebar-accent text-foreground",
                sidebarCollapsed && "justify-center px-0",
              )}
            >
              {active && (
                <motion.span
                  layoutId="sidebar-indicator"
                  className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-primary"
                />
              )}
              <item.icon className={cn("size-[18px] shrink-0 text-muted-foreground transition-colors", active && "text-primary")} strokeWidth={1.75} />
              {!sidebarCollapsed && <span>{item.label}</span>}
            </Link>
          );
          return sidebarCollapsed ? (
            <Tooltip key={item.to}>
              <TooltipTrigger asChild>{link}</TooltipTrigger>
              <TooltipContent side="right">{item.label}</TooltipContent>
            </Tooltip>
          ) : (
            link
          );
        })}
      </nav>

      <div className="mt-auto flex flex-col gap-1 px-3 pb-4">
        <Link
          to="/configuracoes"
          className={cn(
            "flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium text-sidebar-foreground transition-colors hover:bg-sidebar-accent",
            pathname.startsWith("/configuracoes") && "bg-sidebar-accent text-foreground",
            sidebarCollapsed && "justify-center px-0",
          )}
        >
          <Settings className="size-[18px] text-muted-foreground" strokeWidth={1.75} />
          {!sidebarCollapsed && <span>Configurações</span>}
        </Link>
        <div className={cn("mt-1 flex items-center gap-3 rounded-xl border border-line bg-concrete/60 p-2", sidebarCollapsed && "justify-center p-1.5")}>
          <div className="grid size-8 shrink-0 place-items-center rounded-full bg-graphite text-xs font-semibold text-primary-foreground">
            {currentUser.initials}
          </div>
          {!sidebarCollapsed && (
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-foreground">{currentUser.name}</p>
              <p className="truncate text-xs text-muted-foreground">{currentUser.role}</p>
            </div>
          )}
        </div>
        <button
          onClick={toggleSidebar}
          className="mt-1 flex h-9 items-center justify-center gap-2 rounded-xl text-xs font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground"
          aria-label={sidebarCollapsed ? "Expandir menu" : "Recolher menu"}
        >
          {sidebarCollapsed ? <ChevronsRight className="size-4" /> : <><ChevronsLeft className="size-4" /> Recolher</>}
        </button>
      </div>
    </motion.aside>
  );
}

export function MobileNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const items = [nav[0], nav[2], nav[5], nav[6], nav[8]];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 flex h-16 items-center justify-around border-t border-line bg-card/95 backdrop-blur md:hidden">
      {items.map((item) => {
        const active = item.to === "/" ? pathname === "/" : (pathname === item.to || pathname.startsWith(`${item.to}/`));
        return (
          <Link key={item.to} to={item.to} className="flex flex-col items-center gap-1 px-2 text-[11px] font-medium text-muted-foreground">
            <item.icon className={cn("size-5", active && "text-primary")} strokeWidth={1.75} />
            <span className={cn(active && "text-foreground")}>{item.label.split(" ")[0]}</span>
          </Link>
        );
      })}
    </nav>
  );
}
