# Análise Inteligente de Projetos

Nova área do sistema que recebe projetos em PDF e DWG e os transforma em quantitativos de materiais, serviços, elementos, etapas e memória de cálculo — tudo com origem rastreável e revisão humana. Nada do que já existe é alterado: mesma identidade visual, mesmos componentes, mesma navegação.

## Novo item no menu

"Análise de Projetos IA" entra na barra lateral (e no menu do celular), com ícone de planta/IA, entre Acompanhamento e Relatórios.

## Telas

**1. Página inicial** — título "Análise Inteligente de Projetos" com a frase de apoio, seis cartões de visão geral (Documentos 8, Elementos 1.284, Materiais 436, Serviços 192, Pendências 17, Confiança 94%), botões "Nova análise" e "Histórico de análises", lista das análises anteriores e o diagrama do raciocínio (Documento → Elemento → Geometria → Medição → Serviço → Material → Etapa → Quantitativo → Planejamento). Quando não há análise, aparece o estado vazio com "Analisar primeira obra".

**2. Nova análise (fluxo em etapas)**
- Etapa 1: escolher a obra (as obras atuais mais a obra de demonstração Residencial Jardim das Palmeiras, 2 pavimentos, 486 m²), mostrando cliente, endereço, área, responsável e status.
- Etapa 2: área grande de arrastar e soltar arquivos, com seleção manual e múltiplos arquivos; formatos PDF e DWG indicados com clareza. Uma opção "usar os 8 projetos da obra de demonstração" preenche a lista para a apresentação.
- Etapa 3: cada arquivo listado com nome, extensão, tamanho, disciplina (lista completa, editável), revisão e situação. Distinção visual entre PDF (interpretação visual e documental: plantas, cotas, escalas, legendas, tabelas) e DWG (geometria, layers, blocos, cotas, coordenadas), com um resumo do que será extraído de cada tipo.
- Botão de destaque "Analisar projetos com IA".

**3. Processamento** — tela dedicada com as 14 etapas sequenciais em sequência (concluída / em andamento / pendente), barra de progresso com percentual, frase explicativa do momento atual e contadores de arquivos processados e elementos identificados. Ao terminar, leva ao resultado.

**4. Resultado da análise** — cabeçalho com obra, arquivos analisados, data e situação; seis cartões (Elementos, Materiais, Serviços, Etapas, Pendências, Confiança); aviso discreto de que a análise é gerada por IA e recomenda validação técnica; botões "Enviar dados para a obra" e "Exportar" (PDF/Excel). Abas:

- **Resumo**: cobertura por disciplina, quantitativos gerados, pendências, compatibilização (6 conflitos) e atalho "Ver pendências".
- **Etapas**: 12 etapas da obra em cartões expansíveis com contagens e, ao abrir, materiais e serviços da etapa.
- **Elementos**: tabela com elemento, código, categoria, pavimento, ambiente, dimensão, origem, confiança e situação; abre o detalhe do elemento.
- **Materiais** e **Serviços**: tabelas com filtros (etapa, pavimento, categoria, disciplina, confiança, situação), busca, seleção múltipla, "Ver memória de cálculo", "Ver origem", aprovar individual e "Aprovar selecionados".
- **Memória de cálculo**: lista dos cálculos; cada um abre um painel lateral com dados utilizados e sua origem (arquivo, layer, prancha, página), o cálculo passo a passo, resultado, confiança e situação — incluindo o exemplo completo da Parede P-023.
- **Inconsistências**: cartões de divergência (DWG vs PDF, arquitetônico vs detalhamento) com impacto e ações "Utilizar DWG", "Utilizar PDF", "Definir manualmente"; e as premissas usadas, com "Confirmar", "Alterar", "Solicitar revisão".
- **Documentos**: tabela com documento, tipo, disciplina, revisão, elementos identificados e situação; aviso de nova revisão detectada (R02 → R03) com o resumo de impacto (27 modificados, 4 removidos, 8 adicionados, 6 quantitativos impactados).

**5. Ver origem** — visualizador dividido: à esquerda a planta simulada com o elemento destacado; à direita as informações e a rastreabilidade completa do elemento.

**6. Compatibilização** — seção mostrando o cruzamento entre disciplinas em torno de um mesmo elemento (parede, pilar, tomadas, tubulação).

## Comportamentos

- Edição manual de qualquer valor recalcula área, quantitativos, materiais e serviços ligados, marca "Valor alterado manualmente" e registra no histórico de alterações (com data, hora e autor).
- Confiança classificada em Alta (90–100%), Média (70–89%) e Baixa (<70%), com selo além do número; itens de baixa confiança entram em revisão automaticamente.
- Situações: Gerado pela IA, Revisão necessária, Aprovado, Alterado manualmente, Descartado.
- "Enviar dados para a obra" abre janela com as opções (quantitativo, planejamento, cronograma, compras, previsão de materiais) e confirma a integração usando os dados da demonstração.
- Avisos curtos após aprovar, editar, recalcular, integrar e exportar; carregamento com esqueleto e transições suaves entre abas.

## Detalhes técnicos

- Rotas novas: `src/routes/analise-ia.index.tsx` (painel + histórico), `analise-ia.nova.tsx` (obra → upload → classificação → processamento) e `analise-ia.$analiseId.tsx` (resultado com abas por query param). Sidebar/MobileNav ganham a entrada; nenhuma rota existente é tocada.
- Camada de dados: `src/data/analise-mock.ts` (dados da obra de demonstração) e `src/lib/analysis-service.ts` expondo `createAnalysis`, `uploadDocument`, `startAnalysis`, `getAnalysis`, `getElements`, `getMaterials`, `getServices`, `getIssues`, `approveItem`, `updateItem` — todas assíncronas, para trocar por API real depois sem mexer na interface.
- Estado da funcionalidade em `src/lib/analysis-store.tsx` (provider próprio montado no AppShell), sem alterar `demo-store`.
- Tipos em `src/types/analysis.ts`: Analysis, Document, Element, MaterialQuantity, ServiceQuantity, Calculation, Source, Issue, Assumption, ChangeLogEntry — com campos CAD (layer, entidade, coordenadas, comprimento, área, perímetro) prontos para o backend.
- Componentes modulares em `src/components/analise/`: FileUpload, DocumentClassifier, AnalysisProgress, ConfidenceBadge, AnalysisStatusBadge, QuantitativeTable, CalculationMemory (drawer), ProjectViewer, InconsistencyCard, AssumptionCard, AnalysisSummary, StageCard, ElementDetails, SourceReference, ReviewActions, ReasoningFlow, IntegrationDialog, ExportMenu.
- Reutiliza os componentes atuais (PageHeader, StatCard, ProgressBar, Reveal, tabelas, drawer/dialog/tabs do shadcn, sonner) e os tokens de cor/tipografia existentes; sem novas cores nem novas fontes.
- Exportação gera arquivos no navegador (CSV para Excel, impressão/PDF simples) a partir dos dados da análise.
- `head()` próprio com título e descrição em cada rota nova; responsividade com tabelas roláveis e cartões empilhados no celular.
