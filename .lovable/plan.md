# Demo — Sistema de Gestão de Obras · Princípio Construtora

Demo navegável, com dados simulados realistas, cobrindo as 13 telas do briefing e o fluxo principal de apresentação (Cronograma → Etapa → Material → Estoque → Compra). Sem backend: todo o estado vive no navegador durante a sessão (criação de obra, reordenação de etapas, solicitação de compra, atualização de andamento).

## Identidade visual

- Paleta exata do briefing (laranja #FD5902 como acento controlado; base clara em off-white #F3F2EF, cards brancos, bordas #D6D6D6, textos #8A8A8A / #161616).
- Barlow Condensed 700/800 para títulos, KPIs e percentuais; Inter 400/500/600 para o restante (carregadas via Google Fonts).
- Cards com raio 16px, sombras quase imperceptíveis, muito respiro, ícones Lucide finos.
- Microanimações: entrada de cards (fade + translateY), barras de progresso e contadores de KPI animando ao carregar, sidebar recolhendo suavemente, hover com leve elevação, modais/drawers com scale + fade, skeleton em ações simuladas.

## Estrutura de navegação

```text
Sidebar (recolhível)          Rotas
─────────────────────         ─────────────────────────────────────────
PRINCÍPIO                     /                      Visão Geral (dashboard)
Visão Geral                   /obras                 Lista de obras + modal Nova obra
Obras                         /obras/$id             Detalhe da obra (tabs)
Cronograma                      ├ visão geral · projetos · etapas · cronograma · materiais · compras
Etapas                        /obras/$id/etapas/$etapaId/$servicoId   Detalhe do serviço (Resumo/Materiais/Execução)
Materiais                     /cronograma            Gantt + Linha do tempo + Lista
Compras                       /etapas                Etapas e serviços (expansíveis, drag and drop)
Relatórios                    /materiais             Planejamento de materiais + drawer + Previsão de consumo
──────                        /compras               Kanban + detalhe do pedido com cotações
Configurações                 /acompanhamento        Planejado x realizado + modal Atualizar andamento
Carlos Mendes                 /relatorios            Cards de relatórios
                              /configuracoes         Tela simples de preferências
```

Header: nome da página, breadcrumb, busca global (Cmd+K com resultados simulados: Alvenaria 2º pavimento · Cimento CP II · Pedido #023), notificações, avatar (Carlos Mendes — Engenheiro Responsável).

## Telas

1. **Visão Geral** — saudação, seletor de obra, 5 StatCards (32%, prazo, custo previsto, materiais previstos, compras realizadas), comparação Previsto 34% x Executado 32%, gráfico de evolução física (Ago–Dez, Dez tracejado como previsão), Próximas etapas, card **Atenção** com materiais necessários / em estoque / necessidade de compra e botão **Planejar compra**, card **Insights da obra** (4 insights do briefing).
2. **Obras** — 3 cards com imagens arquitetônicas geradas, progresso, prazo, responsável, status; modal **Nova obra** que adiciona um card na lista com toast.
3. **Detalhe da obra** — header com nome, local, 32%, tabs internas reutilizando as telas de projetos, etapas, cronograma, materiais e compras filtradas pela obra.
4. **Projetos** — 4 cards processados, área drag and drop (PDF/DWG/IFC), simulação em 3 passos (Enviando → Analisando → Processado) e painel "Informações identificadas" com botão **Revisar informações** e campos editáveis.
5. **Etapas e serviços** — 10 etapas numeradas em cards expansíveis com status/percentual, drag and drop para reordenar, adicionar/editar/excluir etapa, serviços com datas, progresso, responsável e quantidade, botão **Adicionar serviço**.
6. **Detalhe do serviço** (Alvenaria — 2º pavimento) — dados do serviço, tabs Resumo / Materiais / Execução, tabela Material · Previsto · Disponível · Necessidade, custo estimado R$ 16.840, CTA **Planejar compra**.
7. **Cronograma** — Gantt customizado (Ago–Fev), cores por status, linha vertical HOJE, tooltip ao hover, clique abre a etapa, botão **Editar cronograma**, alternância Gantt / Linha do tempo / Lista.
8. **Materiais** — filtros por período, 4 cards, tabela com chips de status, drawer lateral com histórico de compras e preço médio, seção **Previsão de consumo** com seletor de material, gráfico (estoque, consumo previsto, estoque mínimo), alerta e botão **Planejar reposição**.
9. **Compras** — kanban com 5 colunas e pedidos de exemplo (#021, #023 e outros), detalhe do pedido em drawer com materiais, fornecedores, destaque **Melhor preço — Center Material R$ 14.570** e botão **Aprovar compra** que move o card de coluna.
10. **Acompanhamento** — Planejado 34% / Executado 32% / Diferença -2%, etapas com previsto x realizado, modal **Atualizar andamento** com upload simulado de foto; seção **Previsto x Realizado de materiais** (Cimento +6,8%, Blocos -550) com tendências visuais.
11. **Relatórios** — 5 cards com **Visualizar** (abre prévia em drawer) e **Exportar PDF** (toast simulado).

## Fluxo principal da demo

Alerta no dashboard → detalhe da etapa Alvenaria 2º pavimento (tab Materiais já aberta, revelando em sequência necessários → estoque → necessidade de compra) → **Planejar compra** → toast "Solicitação de compra criada." → redireciona para Compras com o novo pedido destacado na coluna **Necessidade identificada**.

## Responsividade

Desktop-first; em tablet a sidebar recolhe para ícones; no celular vira menu inferior/drawer com foco em Dashboard, Cronograma (lista), Materiais, Atualizar andamento e alertas.

## Detalhes técnicos

- Stack existente: TanStack Start + React 19 + Tailwind v4 + shadcn/ui (já instalados) + Lucide + Recharts + Sonner + Vaul.
- Adicionar `@dnd-kit/core` e `@dnd-kit/sortable` para reordenar etapas e o kanban; `motion` para as microanimações.
- Tokens da paleta em `src/styles.css` (oklch) e fontes via `<link>` em `__root.tsx`; nenhuma cor hardcoded nos componentes.
- Dados mockados em `src/data/` (obras, etapas, serviços, materiais, compras, insights, evolução física, consumo).
- Estado da demo em um store leve (React context) para obras criadas, ordem das etapas, pedidos e andamentos atualizados na sessão.
- Componentes reutilizáveis em `src/components/`: AppShell (Sidebar, Header, PageHeader), StatCard, ProgressCard, AlertCard, ProjectCard, StageCard, MaterialTable, StatusBadge, ProgressBar, GanttChart, PurchaseCard, InsightCard, FileUpload, GlobalSearch, além de Dialog/Drawer/Toast do shadcn.
- Cada rota com `head()` próprio (título e descrição em português).
- Imagens arquitetônicas das 3 obras geradas e salvas em `src/assets/`.
