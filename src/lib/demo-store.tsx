// Estado de interface compartilhado pelo AppShell (menu lateral e busca ⌘K). Os dados vêm do banco.
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

interface UiState {
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
}

const UiContext = createContext<UiState | null>(null);

export function DemoProvider({ children }: { children: ReactNode }) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const toggleSidebar = useCallback(() => setSidebarCollapsed((v) => !v), []);
  const value = useMemo(() => ({ sidebarCollapsed, toggleSidebar, searchOpen, setSearchOpen }), [sidebarCollapsed, toggleSidebar, searchOpen]);
  return <UiContext.Provider value={value}>{children}</UiContext.Provider>;
}

export function useDemo() {
  const ctx = useContext(UiContext);
  if (!ctx) throw new Error("useDemo must be used within DemoProvider");
  return ctx;
}
