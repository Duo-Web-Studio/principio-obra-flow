import { Link, useRouterState } from "@tanstack/react-router";
import { Bell, ChevronRight, Search } from "lucide-react";
import { useDemo } from "@/lib/demo-store";
const notificacoes: { id: string; titulo: string; detalhe: string; tempo: string; lida: boolean }[] = [];
import { useQuery } from "@tanstack/react-query";
import { useSession } from "@/routes/_authenticated/route";
import { initialsOf, roleLabel } from "./Sidebar";
import { obrasQuery } from "@/lib/obras-api";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const titles: Record<string, string> = {
  "/": "Visão Geral",
  "/obras": "Obras",
  "/cronograma": "Cronograma",
  "/etapas": "Etapas",
  "/materiais": "Materiais",
  "/compras": "Compras",
  "/acompanhamento": "Acompanhamento",
  "/relatorios": "Relatórios",
  "/configuracoes": "Configurações",
};

export function Header() {
  const { setSearchOpen } = useDemo();
  const session = useSession();
  const { data: obrasData } = useQuery({ ...obrasQuery, enabled: session.role === "admin" });
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const segments = pathname.split("/").filter(Boolean);
  const rootKey = "/" + (segments[0] ?? "");
  const title = titles[rootKey] ?? "Princípio";
  const unread = notificacoes.filter((n) => !n.lida).length;

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b border-line bg-background/80 px-4 backdrop-blur md:px-8">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <div className="md:hidden grid size-7 place-items-center rounded-md bg-graphite">
          <span className="font-display text-sm font-extrabold text-primary-foreground">P</span>
        </div>
        <h2 className="truncate font-display text-lg font-bold tracking-tight text-foreground">{title}</h2>
        {segments[0] === "obras" && segments[1] && (
          <div className="hidden items-center gap-1 text-xs text-muted-foreground sm:flex">
            <ChevronRight className="size-3.5" />
            <span className="truncate">{obrasData?.find((o) => o.id === segments[1])?.nome ?? "Obra"}</span>
            {segments[2] === "etapas" && <><ChevronRight className="size-3.5" /><span>Etapa</span></>}
          </div>
        )}
      </div>

      <button
        onClick={() => setSearchOpen(true)}
        className="hidden h-9 w-72 items-center gap-2 rounded-xl border border-line bg-card px-3 text-sm text-muted-foreground transition-colors hover:border-border sm:flex lg:w-80"
      >
        <Search className="size-4" />
        <span className="flex-1 truncate text-left">Buscar etapa, serviço, material ou compra...</span>
        <kbd className="rounded-md border border-line bg-concrete px-1.5 py-0.5 font-sans text-[10px] font-medium">⌘K</kbd>
      </button>
      <button onClick={() => setSearchOpen(true)} className="grid size-9 place-items-center rounded-xl border border-line bg-card sm:hidden" aria-label="Buscar">
        <Search className="size-4" />
      </button>

      <Popover>
        <PopoverTrigger asChild>
          <button className="relative grid size-9 place-items-center rounded-xl border border-line bg-card text-foreground transition-colors hover:bg-accent" aria-label="Notificações">
            <Bell className="size-4" strokeWidth={1.75} />
            {unread > 0 && <span className="absolute right-2 top-2 size-2 rounded-full bg-primary ring-2 ring-card" />}
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-80 rounded-2xl p-2">
          <p className="px-2 py-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Notificações</p>
          {notificacoes.map((n) => (
            <div key={n.id} className={cn("rounded-xl p-2.5 transition-colors hover:bg-accent", !n.lida && "bg-primary/5")}>
              <div className="flex items-start gap-2">
                <span className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", n.lida ? "bg-border" : "bg-primary")} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium leading-snug text-foreground">{n.titulo}</p>
                  <p className="text-xs text-muted-foreground">{n.detalhe}</p>
                </div>
                <span className="shrink-0 text-[11px] text-muted-foreground">{n.tempo}</span>
              </div>
            </div>
          ))}
        </PopoverContent>
      </Popover>

      <Link to="/configuracoes" className="flex items-center gap-2.5 rounded-xl py-1 pl-1 pr-2 transition-colors hover:bg-accent">
        <div className="grid size-8 place-items-center rounded-full bg-graphite text-xs font-semibold text-primary-foreground">{initialsOf(session.nome)}</div>
        <div className="hidden leading-tight lg:block">
          <p className="text-sm font-medium text-foreground">{session.nome}</p>
          <p className="text-[11px] text-muted-foreground">{roleLabel(session.role)}</p>
        </div>
      </Link>
    </header>
  );
}
