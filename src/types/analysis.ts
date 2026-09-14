/**
 * Modelos de dados da funcionalidade "Análise Inteligente de Projetos".
 * Estruturados para que os mocks possam ser substituídos por um backend real
 * (interpretação de PDF + processamento CAD de DWG) sem alterar a interface.
 */

export type DocumentType = "PDF" | "DWG";

export type Discipline =
  | "Arquitetônico"
  | "Estrutural"
  | "Fundação"
  | "Hidráulico"
  | "Sanitário"
  | "Elétrico"
  | "Cobertura"
  | "Incêndio"
  | "Climatização"
  | "Paisagismo"
  | "Memorial descritivo"
  | "Especificações técnicas"
  | "Outros";

export const DISCIPLINES: Discipline[] = [
  "Arquitetônico",
  "Estrutural",
  "Fundação",
  "Hidráulico",
  "Sanitário",
  "Elétrico",
  "Cobertura",
  "Incêndio",
  "Climatização",
  "Paisagismo",
  "Memorial descritivo",
  "Especificações técnicas",
  "Outros",
];

export type DocumentStatus = "Pronto para análise" | "Interpretado" | "Processando" | "Erro";

export type ItemStatus =
  | "Gerado pela IA"
  | "Revisão necessária"
  | "Aprovado"
  | "Alterado manualmente"
  | "Descartado";

export type IssueStatus = "Revisão necessária" | "Resolvido" | "Revisão técnica necessária";

export interface AnalysisDocument {
  id: string;
  name: string;
  type: DocumentType;
  discipline: Discipline;
  revision: string;
  size: string;
  status: DocumentStatus;
  pages?: number;
  layers?: string[];
  elementsFound: number;
  previousRevision?: string;
  /** Caminho do arquivo enviado/analisado, quando disponível para visualização. */
  fileUrl?: string;
}

/** Origem rastreável de um dado usado pela IA. */
export interface Source {
  documentId: string;
  documentName: string;
  type: DocumentType;
  /** Página (PDF) */
  page?: number;
  /** Prancha (PDF) */
  sheet?: string;
  /** Layer CAD (DWG) */
  layer?: string;
  /** Entidade CAD (DWG), ex.: "Polyline #2381" */
  entity?: string;
  /** Coordenada aproximada no desenho, em unidades do projeto */
  coordinates?: { x: number; y: number };
}

export interface ElementDimensions {
  comprimento?: number;
  altura?: number;
  espessura?: number;
  largura?: number;
  area?: number;
  areaLiquida?: number;
  perimetro?: number;
  volume?: number;
  unidade?: string;
}

export interface ConstructiveElement {
  id: string;
  code: string;
  /** Ex.: Parede, Pilar, Viga, Laje, Porta... */
  type: string;
  category: string;
  floor: string;
  room: string;
  dimensions: ElementDimensions;
  dimensionLabel: string;
  sources: Source[];
  confidence: number;
  status: ItemStatus;
  /** Disciplinas que também referenciam este elemento (compatibilização) */
  relatedDisciplines?: { discipline: Discipline; description: string }[];
  calculationId?: string;
}

export interface CalculationStep {
  label: string;
  expression: string;
  result: string;
}

export interface CalculationInput {
  label: string;
  value: string;
  source: Source;
  assumption?: boolean;
}

export interface Calculation {
  id: string;
  title: string;
  elementCode?: string;
  floor?: string;
  room?: string;
  inputs: CalculationInput[];
  steps: CalculationStep[];
  result: string;
  unit: string;
  confidence: number;
  status: ItemStatus;
  assumptions?: string[];
}

export interface MaterialQuantity {
  id: string;
  material: string;
  category: string;
  quantity: number;
  unit: string;
  stage: string;
  floor: string;
  discipline: Discipline;
  sourcesLabel: string;
  sources: Source[];
  elementIds: string[];
  confidence: number;
  status: ItemStatus;
  calculationId?: string;
}

export interface ServiceQuantity {
  id: string;
  service: string;
  stage: string;
  quantity: number;
  unit: string;
  floor: string;
  discipline: Discipline;
  sourcesLabel: string;
  sources: Source[];
  elementIds: string[];
  confidence: number;
  status: ItemStatus;
  calculationId?: string;
}

export interface Stage {
  id: string;
  numero: number;
  nome: string;
  materiais: number;
  servicos: number;
  elementos: number;
  pendencias: number;
}

export interface IssueOption {
  label: string;
  value: string;
}

export interface Issue {
  id: string;
  type: "Divergência de dimensão" | "Divergência entre projetos" | "Informação ausente" | "Interferência entre disciplinas";
  severity: "Alta" | "Média" | "Baixa";
  title: string;
  description: string;
  impact: string;
  comparison?: { label: string; value: string }[];
  sources: Source[];
  options: IssueOption[];
  status: IssueStatus;
}

export interface Assumption {
  id: string;
  title: string;
  description: string;
  value: string;
  origin: string;
  confidence: number;
  status: "Pendente" | "Confirmada" | "Alterada" | "Em revisão";
}

export interface ChangeLogEntry {
  id: string;
  at: string;
  author: string;
  description: string;
}

export interface DisciplineCoverage {
  discipline: Discipline;
  coverage: number;
}

export interface Analysis {
  id: string;
  projectId: string;
  projectName: string;
  status: "Análise concluída" | "Processando" | "Rascunho";
  createdAt: string;
  confidence: number;
  documents: AnalysisDocument[];
  elements: ConstructiveElement[];
  materials: MaterialQuantity[];
  services: ServiceQuantity[];
  stages: Stage[];
  issues: Issue[];
  assumptions: Assumption[];
  calculations: Calculation[];
  coverage: DisciplineCoverage[];
  compatibility: {
    conflitos: number;
    relacoes: { disciplina: Discipline; descricao: string }[];
    elementoBase: string;
  };
  totals: {
    elementos: number;
    materiais: number;
    servicos: number;
    etapas: number;
    pendencias: number;
  };
}

export type ConfidenceLevel = "Alta confiança" | "Média confiança" | "Baixa confiança";

export function confidenceLevel(value: number): ConfidenceLevel {
  if (value >= 90) return "Alta confiança";
  if (value >= 70) return "Média confiança";
  return "Baixa confiança";
}
