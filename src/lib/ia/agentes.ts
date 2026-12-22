// Registro dos agentes da análise multiagente (compartilhado entre cliente e servidor).
// Hierarquia: página → documento → disciplina → obra. O orquestrador resolve a ordem pelas dependências (`dependsOn`).

export type AgenteId =
  | "triagem"
  | "leitura"
  | "consolidacao"
  | "arquitetonico"
  | "estrutural"
  | "hidraulico"
  | "eletrico"
  | "dados"
  | "complementares"
  | "memoriais"
  | "integrador"
  | "decompositor"
  | "complementador"
  | "quantitativos"
  | "compatibilizacao"
  | "dependencias"
  | "auditor_cobertura"
  | "auditor_tecnico"
  | "auditor_rastreabilidade"
  | "auditor"
  | "comparador"
  | "planejamento"
  | "cronograma"
  | "compras"
  | "previsao_materiais";

export interface AgenteDef {
  id: AgenteId;
  nome: string;
  descricao: string;
  dependsOn: AgenteId[];
  /** disciplinas de documento consolidadas por este coordenador */
  disciplinas?: string[];
  /** executado em vários passos; mantém o próprio progresso e não é limpo a cada passo */
  incremental?: boolean;
}

export const COORDENADORES: AgenteId[] = ["arquitetonico", "estrutural", "hidraulico", "eletrico", "dados", "complementares", "memoriais"];

export const AGENTES: AgenteDef[] = [
  { id: "triagem", nome: "Inventário e classificação", descricao: "Registra documentos e páginas, classifica disciplina e tipo (somente PDF).", dependsOn: [] },
  { id: "leitura", nome: "Leitor e revisor de páginas", descricao: "Lê cada página individualmente (imagem + texto) e uma segunda leitura confere omissões.", dependsOn: ["triagem"], incremental: true },
  { id: "consolidacao", nome: "Consolidador de documentos", descricao: "Une as informações das páginas de cada PDF em elementos únicos e liga referências internas.", dependsOn: ["leitura"], incremental: true },
  { id: "arquitetonico", nome: "Coordenador Arquitetônico", descricao: "Une todos os PDFs arquitetônicos: ambientes, paredes, esquadrias, pisos, revestimentos, cobertura.", dependsOn: ["consolidacao"], disciplinas: ["arquitetonico"] , incremental: true },
  { id: "estrutural", nome: "Coordenador Estrutural", descricao: "Une todos os PDFs estruturais: fundações, pilares, vigas, lajes, armaduras.", dependsOn: ["consolidacao"], disciplinas: ["estrutural"] , incremental: true },
  { id: "hidraulico", nome: "Coordenador Hidráulico / Sanitário", descricao: "Reconstrói as redes de água, esgoto, pluvial e ventilação: pontos, prumadas, tubulações.", dependsOn: ["consolidacao"], disciplinas: ["hidraulico", "sanitario"] , incremental: true },
  { id: "eletrico", nome: "Coordenador Elétrico", descricao: "Reconstrói quadro → circuito → eletroduto → cabo → ponto.", dependsOn: ["consolidacao"], disciplinas: ["eletrico"] , incremental: true },
  { id: "dados", nome: "Coordenador Dados / CFTV", descricao: "Reconstrói câmera/ponto → local → infraestrutura → cabo → switch/rack/NVR.", dependsOn: ["consolidacao"], disciplinas: ["dados", "cftv"] , incremental: true },
  { id: "complementares", nome: "Coordenador Complementares", descricao: "Incêndio, SPDA, gás, climatização e demais projetos.", dependsOn: ["consolidacao"], disciplinas: ["incendio", "complementar"] , incremental: true },
  { id: "memoriais", nome: "Coordenador Memoriais", descricao: "Especificações técnicas, memoriais descritivos e listas de materiais.", dependsOn: ["consolidacao"], disciplinas: ["memorial", "especificacao"] , incremental: true },
  { id: "integrador", nome: "Integrador da obra", descricao: "Une todas as disciplinas num modelo único por pavimento e ambiente.", dependsOn: COORDENADORES, incremental: true },
  { id: "compatibilizacao", nome: "Compatibilizador", descricao: "Cruza as disciplinas no modelo integrado e aponta conflitos com as fontes dos dois lados.", dependsOn: ["integrador"] },
  { id: "decompositor", nome: "Decompositor construtivo", descricao: "Transforma cada elemento em serviços e materiais com memória de cálculo.", dependsOn: ["integrador"], incremental: true },
  { id: "complementador", nome: "Complementador de medidas", descricao: "Procura em todo o projeto a medida dos itens que ficaram sem quantidade e calcula; quando o dado não existe, faz uma pergunta objetiva e recalcula com a resposta.", dependsOn: ["decompositor"], incremental: true },
  { id: "quantitativos", nome: "Quantificador", descricao: "Consolida quantidades com memória de cálculo e marca medidas não identificadas.", dependsOn: ["complementador"] },
  { id: "dependencias", nome: "Dependências", descricao: "Define a ordem obrigatória entre serviços (o que precisa vir antes).", dependsOn: ["quantitativos"] },
  { id: "auditor_cobertura", nome: "Auditor de cobertura", descricao: "Confere se todas as páginas e elementos chegaram ao modelo.", dependsOn: ["quantitativos", "compatibilizacao"] },
  { id: "auditor_tecnico", nome: "Auditor técnico", descricao: "Aponta quantidades fora do esperado para a obra e materiais incompatíveis.", dependsOn: ["quantitativos"] },
  { id: "auditor_rastreabilidade", nome: "Auditor de rastreabilidade", descricao: "Confere se todo item tem fonte ou justificativa de cálculo.", dependsOn: ["quantitativos"] },
  { id: "auditor", nome: "Auditoria final", descricao: "Ajusta a confiança e define se a análise está completa.", dependsOn: ["auditor_cobertura", "auditor_tecnico", "auditor_rastreabilidade"] },
  { id: "planejamento", nome: "Planejamento", descricao: "Organiza etapas e serviços respeitando as dependências.", dependsOn: ["auditor", "dependencias"] },
  { id: "cronograma", nome: "Cronograma", descricao: "Calcula datas das etapas a partir do planejamento.", dependsOn: ["planejamento"] },
  { id: "compras", nome: "Compras", descricao: "Agrupa necessidades de compra por etapa e data limite.", dependsOn: ["cronograma", "quantitativos"] },
  { id: "previsao_materiais", nome: "Previsão de materiais", descricao: "Estima materiais com perdas para a obra.", dependsOn: ["quantitativos", "auditor"] },
  { id: "comparador", nome: "Comparador de revisões", descricao: "Compara com a versão anterior e propaga os impactos.", dependsOn: ["previsao_materiais", "compras"] },
];

export const agenteById = (id: string) => AGENTES.find((a) => a.id === id);

/** Agentes afetados ao reprocessar: os escolhidos e todos que dependem deles. */
export function agentesAfetados(ids: AgenteId[]): Set<AgenteId> {
  const out = new Set<AgenteId>(ids);
  let changed = true;
  while (changed) {
    changed = false;
    for (const a of AGENTES) {
      if (!out.has(a.id) && a.dependsOn.some((d) => out.has(d))) {
        out.add(a.id);
        changed = true;
      }
    }
  }
  return out;
}

export const DISCIPLINAS: { id: string; nome: string }[] = [
  { id: "arquitetonico", nome: "Arquitetônico" },
  { id: "estrutural", nome: "Estrutural" },
  { id: "hidraulico", nome: "Hidráulico" },
  { id: "sanitario", nome: "Sanitário" },
  { id: "eletrico", nome: "Elétrico" },
  { id: "dados", nome: "Dados / CFTV" },
  { id: "incendio", nome: "Incêndio" },
  { id: "complementar", nome: "Complementar" },
  { id: "memorial", nome: "Memorial descritivo" },
  { id: "especificacao", nome: "Especificação técnica" },
  { id: "nao_classificado", nome: "Não classificado" },
];
export const disciplinaNome = (id: string) => DISCIPLINAS.find((d) => d.id === id)?.nome ?? id;

/** Coordenador responsável por uma disciplina de documento. */
export const coordenadorDe = (disciplina: string) => AGENTES.find((a) => a.disciplinas?.includes(disciplina))?.id;

export const ORIGEM_INFO: Record<string, string> = { extraido: "Extraído do projeto", derivado: "Derivado por cálculo", inferido: "Inferido pela IA", usuario: "Informado pelo usuário" };

export const STATUS_PAGINA: Record<string, string> = {
  pendente: "Aguardando", lendo: "Lendo", interpretada: "Interpretada", revisando: "Validando", validada: "Validada", ilegivel: "Ilegível", erro: "Erro",
};

/** Ao adicionar documentos: refaz triagem/leitura/consolidação e etapas finais, mas só os coordenadores das disciplinas recebidas. */
export function agentesAfetadosPorDisciplinas(disciplinas: string[]): Set<AgenteId> {
  const out = agentesAfetados(["triagem"]);
  for (const a of AGENTES) if (a.disciplinas && !a.disciplinas.some((d) => disciplinas.includes(d))) out.delete(a.id);
  return out;
}
