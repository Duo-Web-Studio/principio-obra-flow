import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { analiseDemo } from "@/data/analise-mock";
import { currentUser } from "@/data/mock";
import type {
  Analysis,
  Assumption,
  ChangeLogEntry,
  ConstructiveElement,
  Issue,
  ItemStatus,
  MaterialQuantity,
  ServiceQuantity,
} from "@/types/analysis";

/** Área líquida total de alvenaria usada como base para o recálculo proporcional. */
const BASE_ALVENARIA_M2 = 612;

type Kind = "material" | "servico" | "elemento";

interface AnalysisContextValue {
  analysis: Analysis;
  materials: MaterialQuantity[];
  services: ServiceQuantity[];
  elements: ConstructiveElement[];
  issues: Issue[];
  assumptions: Assumption[];
  changeLog: Record<string, ChangeLogEntry[]>;
  integrated: string[];
  approve: (kind: Kind, id: string) => void;
  approveMany: (kind: Kind, ids: string[]) => void;
  discard: (kind: Kind, id: string) => void;
  updateQuantity: (kind: "material" | "servico", id: string, quantity: number) => void;
  updateElementHeight: (elementId: string, altura: number) => { antes: number; depois: number } | null;
  resolveIssue: (issueId: string, optionLabel: string) => void;
  resolveAssumption: (id: string, status: Assumption["status"], value?: string) => void;
  setIntegrated: (targets: string[]) => void;
  pendencias: number;
}

const AnalysisContext = createContext<AnalysisContextValue | null>(null);

function now() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} — ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function entry(description: string): ChangeLogEntry {
  return { id: `log-${Math.random().toString(36).slice(2, 9)}`, at: now(), author: currentUser.name, description };
}

export function AnalysisProvider({ children }: { children: ReactNode }) {
  const [materials, setMaterials] = useState<MaterialQuantity[]>(analiseDemo.materials);
  const [services, setServices] = useState<ServiceQuantity[]>(analiseDemo.services);
  const [elements, setElements] = useState<ConstructiveElement[]>(analiseDemo.elements);
  const [issues, setIssues] = useState<Issue[]>(analiseDemo.issues);
  const [assumptions, setAssumptions] = useState<Assumption[]>(analiseDemo.assumptions);
  const [changeLog, setChangeLog] = useState<Record<string, ChangeLogEntry[]>>({
    "el-p023": [entry("IA identificou: altura = 2,80 m a partir da prancha ARQ-04.")],
  });
  const [integrated, setIntegratedState] = useState<string[]>([]);

  const log = useCallback((itemId: string, description: string) => {
    setChangeLog((prev) => ({ ...prev, [itemId]: [...(prev[itemId] ?? []), entry(description)] }));
  }, []);

  const setStatus = useCallback((kind: Kind, id: string, status: ItemStatus) => {
    if (kind === "material") setMaterials((p) => p.map((m) => (m.id === id ? { ...m, status } : m)));
    if (kind === "servico") setServices((p) => p.map((s) => (s.id === id ? { ...s, status } : s)));
    if (kind === "elemento") setElements((p) => p.map((e) => (e.id === id ? { ...e, status } : e)));
  }, []);

  const approve = useCallback(
    (kind: Kind, id: string) => {
      setStatus(kind, id, "Aprovado");
      log(id, "Quantitativo aprovado.");
    },
    [setStatus, log],
  );

  const approveMany = useCallback(
    (kind: Kind, ids: string[]) => {
      ids.forEach((id) => setStatus(kind, id, "Aprovado"));
    },
    [setStatus],
  );

  const discard = useCallback(
    (kind: Kind, id: string) => {
      setStatus(kind, id, "Descartado");
      log(id, "Item descartado pelo usuário.");
    },
    [setStatus, log],
  );

  const updateQuantity = useCallback(
    (kind: "material" | "servico", id: string, quantity: number) => {
      if (kind === "material") {
        setMaterials((p) =>
          p.map((m) => {
            if (m.id !== id) return m;
            log(id, `${m.material}: ${m.quantity} → ${quantity} ${m.unit} (alterado manualmente).`);
            return { ...m, quantity, status: "Alterado manualmente" };
          }),
        );
      } else {
        setServices((p) =>
          p.map((s) => {
            if (s.id !== id) return s;
            log(id, `${s.service}: ${s.quantity} → ${quantity} ${s.unit} (alterado manualmente).`);
            return { ...s, quantity, status: "Alterado manualmente" };
          }),
        );
      }
    },
    [log],
  );

  /**
   * Altera a altura de um elemento e recalcula área bruta, área líquida e os
   * quantitativos de materiais e serviços derivados desse elemento.
   */
  const updateElementHeight = useCallback(
    (elementId: string, altura: number) => {
      const el = elements.find((e) => e.id === elementId);
      if (!el || !el.dimensions.comprimento) return null;
      const comprimento = el.dimensions.comprimento;
      const aberturas = (el.dimensions.area ?? 0) - (el.dimensions.areaLiquida ?? 0);
      const areaAntes = el.dimensions.areaLiquida ?? 0;
      const area = Number((comprimento * altura).toFixed(2));
      const areaLiquida = Number((area - aberturas).toFixed(2));
      const delta = areaLiquida - areaAntes;
      const fator = 1 + delta / BASE_ALVENARIA_M2;

      setElements((p) =>
        p.map((e) =>
          e.id === elementId
            ? {
                ...e,
                dimensions: { ...e.dimensions, altura, area, areaLiquida },
                dimensionLabel: `${comprimento.toFixed(2).replace(".", ",")} × ${altura.toFixed(2).replace(".", ",")} m`,
                status: "Alterado manualmente",
              }
            : e,
        ),
      );
      log(elementId, `${currentUser.name} alterou a altura: ${(el.dimensions.altura ?? 0).toFixed(2).replace(".", ",")} m → ${altura.toFixed(2).replace(".", ",")} m.`);
      log(elementId, `Quantitativo recalculado: ${areaAntes.toFixed(2).replace(".", ",")} m² → ${areaLiquida.toFixed(2).replace(".", ",")} m².`);

      setMaterials((p) =>
        p.map((m) => (m.elementIds.includes(elementId) ? { ...m, quantity: Number((m.quantity * fator).toFixed(2)), status: "Alterado manualmente" } : m)),
      );
      setServices((p) =>
        p.map((s) => (s.elementIds.includes(elementId) ? { ...s, quantity: Number((s.quantity * fator).toFixed(2)), status: "Alterado manualmente" } : s)),
      );

      return { antes: areaAntes, depois: areaLiquida };
    },
    [elements, log],
  );

  const resolveIssue = useCallback(
    (issueId: string, optionLabel: string) => {
      setIssues((p) => p.map((i) => (i.id === issueId ? { ...i, status: "Resolvido" } : i)));
      log(issueId, `Inconsistência resolvida com a opção "${optionLabel}".`);
    },
    [log],
  );

  const resolveAssumption = useCallback(
    (id: string, status: Assumption["status"], value?: string) => {
      setAssumptions((p) => p.map((a) => (a.id === id ? { ...a, status, value: value ?? a.value } : a)));
    },
    [],
  );

  const setIntegrated = useCallback((targets: string[]) => setIntegratedState(targets), []);

  const pendencias = useMemo(() => {
    const abertos = issues.filter((i) => i.status !== "Resolvido").length;
    const premissas = assumptions.filter((a) => a.status === "Pendente").length;
    const baixa = [...materials, ...services].filter((i) => i.status === "Revisão necessária").length;
    // 5 pendências vêm de itens com baixa confiança em outras disciplinas (dados da demo).
    return 5 + abertos + premissas + baixa;
  }, [issues, assumptions, materials, services]);

  const value = useMemo<AnalysisContextValue>(
    () => ({
      analysis: analiseDemo,
      materials,
      services,
      elements,
      issues,
      assumptions,
      changeLog,
      integrated,
      approve,
      approveMany,
      discard,
      updateQuantity,
      updateElementHeight,
      resolveIssue,
      resolveAssumption,
      setIntegrated,
      pendencias,
    }),
    [materials, services, elements, issues, assumptions, changeLog, integrated, approve, approveMany, discard, updateQuantity, updateElementHeight, resolveIssue, resolveAssumption, setIntegrated, pendencias],
  );

  return <AnalysisContext.Provider value={value}>{children}</AnalysisContext.Provider>;
}

export function useAnalysis() {
  const ctx = useContext(AnalysisContext);
  if (!ctx) throw new Error("useAnalysis deve ser usado dentro de AnalysisProvider");
  return ctx;
}
