/**
 * Camada de serviço da Análise Inteligente de Projetos.
 *
 * Hoje devolve dados simulados, mas todas as funções são assíncronas e têm a
 * mesma assinatura que um backend real teria (interpretação de PDF + processamento
 * CAD de DWG). Para conectar a IA de verdade basta trocar o corpo destas funções
 * por chamadas HTTP — nenhuma tela precisa ser reescrita.
 */
import {
  analiseDemo,
  documentosDemo,
  historicoAnalises,
  obraDemo,
  type AnalysisHistoryItem,
} from "@/data/analise-mock";
import type {
  Analysis,
  AnalysisDocument,
  ConstructiveElement,
  Discipline,
  Issue,
  ItemStatus,
  MaterialQuantity,
  ServiceQuantity,
} from "@/types/analysis";

const delay = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export interface DraftDocument {
  id: string;
  name: string;
  type: "PDF" | "DWG";
  size: string;
  discipline: Discipline;
  revision: string;
  status: "Pronto para análise";
}

export interface CreateAnalysisInput {
  projectId: string;
  projectName: string;
}

export interface AnalysisDraft {
  id: string;
  projectId: string;
  projectName: string;
  documents: DraftDocument[];
}

export const analysisService = {
  async listAnalyses(): Promise<AnalysisHistoryItem[]> {
    await delay(120);
    return historicoAnalises;
  },

  async createAnalysis(input: CreateAnalysisInput): Promise<AnalysisDraft> {
    await delay(120);
    return { id: `draft-${Date.now()}`, ...input, documents: [] };
  },

  async uploadDocument(file: { name: string; size: number }): Promise<DraftDocument> {
    await delay(200);
    const isDwg = file.name.toLowerCase().endsWith(".dwg");
    const lower = file.name.toLowerCase();
    const discipline: Discipline = lower.includes("estrut")
      ? "Estrutural"
      : lower.includes("hidr")
        ? "Hidráulico"
        : lower.includes("elet") || lower.includes("elét")
          ? "Elétrico"
          : lower.includes("cobert")
            ? "Cobertura"
            : lower.includes("memorial")
              ? "Memorial descritivo"
              : "Arquitetônico";
    const revMatch = file.name.match(/R(\d{2})/i);
    return {
      id: `up-${Math.random().toString(36).slice(2, 9)}`,
      name: file.name,
      type: isDwg ? "DWG" : "PDF",
      size: `${(file.size / 1024 / 1024).toFixed(1)} MB`,
      discipline,
      revision: revMatch ? `R${revMatch[1]}` : "R01",
      status: "Pronto para análise",
    };
  },

  /** Documentos da obra de demonstração, para preencher a lista na apresentação. */
  async demoDocuments(): Promise<DraftDocument[]> {
    await delay(150);
    return documentosDemo.map((d) => ({
      id: d.id,
      name: d.name,
      type: d.type,
      size: d.size,
      discipline: d.discipline,
      revision: d.revision,
      status: "Pronto para análise" as const,
    }));
  },

  /** Dispara o processamento. O backend real devolveria um id de job. */
  async startAnalysis(_draftId: string): Promise<{ analysisId: string }> {
    await delay(150);
    return { analysisId: analiseDemo.id };
  },

  async getAnalysis(_id: string): Promise<Analysis> {
    await delay(150);
    return analiseDemo;
  },

  async getDocuments(_id: string): Promise<AnalysisDocument[]> {
    await delay(80);
    return analiseDemo.documents;
  },

  async getElements(_id: string): Promise<ConstructiveElement[]> {
    await delay(80);
    return analiseDemo.elements;
  },

  async getMaterials(_id: string): Promise<MaterialQuantity[]> {
    await delay(80);
    return analiseDemo.materials;
  },

  async getServices(_id: string): Promise<ServiceQuantity[]> {
    await delay(80);
    return analiseDemo.services;
  },

  async getIssues(_id: string): Promise<Issue[]> {
    await delay(80);
    return analiseDemo.issues;
  },

  async approveItem(_id: string, _itemId: string): Promise<{ status: ItemStatus }> {
    await delay(60);
    return { status: "Aprovado" };
  },

  async updateItem(_id: string, _itemId: string, _patch: Record<string, unknown>): Promise<{ status: ItemStatus }> {
    await delay(60);
    return { status: "Alterado manualmente" };
  },

  async integrate(_id: string, _targets: string[]): Promise<{ ok: true }> {
    await delay(300);
    return { ok: true };
  },
};

export { obraDemo };
