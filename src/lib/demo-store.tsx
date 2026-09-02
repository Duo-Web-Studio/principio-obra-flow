import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import {
  etapas as etapasSeed,
  obras as obrasSeed,
  pedidos as pedidosSeed,
  type Etapa,
  type Obra,
  type Pedido,
  type PedidoStatus,
  type Servico,
} from "@/data/mock";

interface DemoState {
  obras: Obra[];
  etapas: Etapa[];
  pedidos: Pedido[];
  sidebarCollapsed: boolean;
  obraAtual: string;
  searchOpen: boolean;
  highlightPedido: string | null;
}

interface DemoActions {
  addObra: (o: Omit<Obra, "id" | "imagem" | "progresso" | "status" | "custoPrevisto" | "materiaisPrevistos" | "comprasRealizadas" | "previsto">) => void;
  setEtapas: (e: Etapa[]) => void;
  addEtapa: (nome: string, responsavel: string) => void;
  updateEtapa: (id: string, patch: Partial<Etapa>) => void;
  removeEtapa: (id: string) => void;
  addServico: (etapaId: string, s: Omit<Servico, "id">) => void;
  updateServicoProgresso: (etapaId: string, servicoId: string, progresso: number) => void;
  createPedidoFromAlvenaria: () => string;
  movePedido: (id: string, status: PedidoStatus) => void;
  aprovarPedido: (id: string, fornecedor: string, valor: number) => void;
  toggleSidebar: () => void;
  setObraAtual: (id: string) => void;
  setSearchOpen: (open: boolean) => void;
  setHighlightPedido: (id: string | null) => void;
}

const DemoContext = createContext<(DemoState & DemoActions) | null>(null);

export function DemoProvider({ children }: { children: ReactNode }) {
  const [obras, setObras] = useState<Obra[]>(obrasSeed);
  const [etapas, setEtapasState] = useState<Etapa[]>(etapasSeed);
  const [pedidos, setPedidos] = useState<Pedido[]>(pedidosSeed);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [obraAtual, setObraAtual] = useState("residencial-aurora");
  const [searchOpen, setSearchOpen] = useState(false);
  const [highlightPedido, setHighlightPedido] = useState<string | null>(null);

  const addObra: DemoActions["addObra"] = useCallback((o) => {
    setObras((prev) => [
      ...prev,
      {
        ...o,
        id: `obra-${Date.now()}`,
        imagem: prev[0]?.imagem ?? "",
        progresso: 0,
        previsto: 0,
        status: "Planejada",
        custoPrevisto: 0,
        materiaisPrevistos: 0,
        comprasRealizadas: 0,
      },
    ]);
  }, []);

  const setEtapas = useCallback((e: Etapa[]) => {
    setEtapasState(e.map((et, i) => ({ ...et, numero: i + 1 })));
  }, []);

  const addEtapa = useCallback((nome: string, responsavel: string) => {
    setEtapasState((prev) => [
      ...prev,
      {
        id: `etapa-${Date.now()}`,
        numero: prev.length + 1,
        nome,
        responsavel,
        progresso: 0,
        status: "Não iniciado",
        inicio: "2027-02-01",
        fim: "2027-02-28",
        materiaisPrevistos: 0,
        servicos: [],
      },
    ]);
  }, []);

  const updateEtapa = useCallback((id: string, patch: Partial<Etapa>) => {
    setEtapasState((prev) => prev.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  }, []);

  const removeEtapa = useCallback((id: string) => {
    setEtapasState((prev) => prev.filter((e) => e.id !== id).map((e, i) => ({ ...e, numero: i + 1 })));
  }, []);

  const addServico = useCallback((etapaId: string, s: Omit<Servico, "id">) => {
    setEtapasState((prev) =>
      prev.map((e) => (e.id === etapaId ? { ...e, servicos: [...e.servicos, { ...s, id: `srv-${Date.now()}` }] } : e)),
    );
  }, []);

  const updateServicoProgresso = useCallback((etapaId: string, servicoId: string, progresso: number) => {
    setEtapasState((prev) =>
      prev.map((e) => {
        if (e.id !== etapaId) return e;
        const servicos = e.servicos.map((s) =>
          s.id === servicoId
            ? { ...s, progresso, status: progresso >= 100 ? "Concluído" : progresso > 0 ? "Em andamento" : s.status }
            : s,
        ) as Servico[];
        const media = Math.round(servicos.reduce((a, s) => a + s.progresso, 0) / servicos.length);
        return { ...e, servicos, progresso: media, status: media >= 100 ? "Concluído" : media > 0 ? "Em andamento" : e.status };
      }),
    );
  }, []);

  const createPedidoFromAlvenaria = useCallback(() => {
    const id = `p024`;
    setPedidos((prev) => {
      if (prev.some((p) => p.id === id)) return prev;
      return [
        {
          id,
          numero: "#024",
          etapa: "Alvenaria 2º pavimento",
          itens: [
            { nome: "Bloco cerâmico", quantidade: "2.650 un" },
            { nome: "Cimento CP II", quantidade: "24 sacos" },
            { nome: "Areia média", quantidade: "5 m³" },
            { nome: "Argamassa", quantidade: "24 sacos" },
          ],
          necessarioAte: "07/12/2026",
          dataPrevista: "06/12/2026",
          status: "Necessidade identificada",
          fornecedores: [
            { nome: "Constrular", valor: 9860, prazo: "2 dias" },
            { nome: "Casa do Construtor", valor: 10240, prazo: "1 dia" },
            { nome: "Center Material", valor: 9720, prazo: "2 dias" },
          ],
          novo: true,
        },
        ...prev,
      ];
    });
    setHighlightPedido(id);
    return id;
  }, []);

  const movePedido = useCallback((id: string, status: PedidoStatus) => {
    setPedidos((prev) => prev.map((p) => (p.id === id ? { ...p, status } : p)));
  }, []);

  const aprovarPedido = useCallback((id: string, fornecedor: string, valor: number) => {
    setPedidos((prev) =>
      prev.map((p) => (p.id === id ? { ...p, status: "Aprovado", fornecedorEscolhido: fornecedor, valor } : p)),
    );
  }, []);

  const toggleSidebar = useCallback(() => setSidebarCollapsed((c) => !c), []);

  const value = useMemo(
    () => ({
      obras,
      etapas,
      pedidos,
      sidebarCollapsed,
      obraAtual,
      searchOpen,
      highlightPedido,
      addObra,
      setEtapas,
      addEtapa,
      updateEtapa,
      removeEtapa,
      addServico,
      updateServicoProgresso,
      createPedidoFromAlvenaria,
      movePedido,
      aprovarPedido,
      toggleSidebar,
      setObraAtual,
      setSearchOpen,
      setHighlightPedido,
    }),
    [obras, etapas, pedidos, sidebarCollapsed, obraAtual, searchOpen, highlightPedido, addObra, setEtapas, addEtapa, updateEtapa, removeEtapa, addServico, updateServicoProgresso, createPedidoFromAlvenaria, movePedido, aprovarPedido, toggleSidebar],
  );

  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>;
}

export function useDemo() {
  const ctx = useContext(DemoContext);
  if (!ctx) throw new Error("useDemo must be used within DemoProvider");
  return ctx;
}
