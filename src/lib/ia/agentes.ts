// Registro dos agentes da análise multiagente (compartilhado entre cliente e servidor).
// O orquestrador resolve a ordem de execução pelas dependências (`dependsOn`).

export type AgenteId =
  | "triagem"
  | "arquitetonico"
  | "estrutural"
  | "hidraulico"
  | "eletrico"
  | "complementares"
  | "memoriais"
  | "quantitativos"
  | "compatibilizacao"
  | "auditor"
  | "planejamento"
  | "cronograma"
  | "compras"
  | "previsao_materiais";

export interface AgenteDef {
  id: AgenteId;
  nome: string;
  descricao: string;
  dependsOn: AgenteId[];
  /** disciplinas de documento lidas por agentes especialistas */
  disciplinas?: string[];
}

const ESPECIALISTAS: AgenteId[] = ["arquitetonico", "estrutural", "hidraulico", "eletrico", "complementares", "memoriais"];

export const AGENTES: AgenteDef[] = [
  { id: "triagem", nome: "Triagem documental", descricao: "Classifica cada documento por disciplina e tipo, e confere PDFs equivalentes aos DWG.", dependsOn: [] },
  { id: "arquitetonico", nome: "Arquitetônico", descricao: "Ambientes, paredes, esquadrias, pisos, revestimentos, forros e cobertura.", dependsOn: ["triagem"], disciplinas: ["arquitetonico"] },
  { id: "estrutural", nome: "Estrutural", descricao: "Fundações, pilares, vigas, lajes, concreto e aço.", dependsOn: ["triagem"], disciplinas: ["estrutural"] },
  { id: "hidraulico", nome: "Hidráulico e sanitário", descricao: "Tubulações, conexões, registros, caixas, louças, metais e pontos.", dependsOn: ["triagem"], disciplinas: ["hidraulico", "sanitario"] },
  { id: "eletrico", nome: "Elétrico", descricao: "Eletrodutos, cabos, circuitos, quadros, tomadas, interruptores e iluminação.", dependsOn: ["triagem"], disciplinas: ["eletrico"] },
  { id: "complementares", nome: "Complementares", descricao: "Incêndio, climatização, gás, SPDA e demais projetos.", dependsOn: ["triagem"], disciplinas: ["incendio", "complementar"] },
  { id: "memoriais", nome: "Especificações e memoriais", descricao: "Especificações técnicas, memoriais descritivos e listas de materiais.", dependsOn: ["triagem"], disciplinas: ["memorial", "especificacao"] },
  { id: "quantitativos", nome: "Quantitativos", descricao: "Consolida quantidades de materiais e serviços do modelo da obra.", dependsOn: ESPECIALISTAS },
  { id: "compatibilizacao", nome: "Compatibilização", descricao: "Cruza as disciplinas e aponta conflitos e divergências.", dependsOn: ESPECIALISTAS },
  { id: "auditor", nome: "Auditor", descricao: "Revisa consistência, rastreabilidade e ajusta a confiança.", dependsOn: ["quantitativos", "compatibilizacao"] },
  { id: "planejamento", nome: "Planejamento", descricao: "Organiza etapas e serviços em sequência de execução.", dependsOn: ["auditor"] },
  { id: "cronograma", nome: "Cronograma", descricao: "Calcula datas das etapas a partir do planejamento.", dependsOn: ["planejamento"] },
  { id: "compras", nome: "Compras", descricao: "Agrupa necessidades de compra por etapa e data limite.", dependsOn: ["cronograma", "quantitativos"] },
  { id: "previsao_materiais", nome: "Previsão de materiais", descricao: "Estima materiais com perdas para a obra.", dependsOn: ["quantitativos", "auditor"] },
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
  { id: "incendio", nome: "Incêndio" },
  { id: "complementar", nome: "Complementar" },
  { id: "memorial", nome: "Memorial descritivo" },
  { id: "especificacao", nome: "Especificação técnica" },
  { id: "nao_classificado", nome: "Não classificado" },
];
export const disciplinaNome = (id: string) => DISCIPLINAS.find((d) => d.id === id)?.nome ?? id;
