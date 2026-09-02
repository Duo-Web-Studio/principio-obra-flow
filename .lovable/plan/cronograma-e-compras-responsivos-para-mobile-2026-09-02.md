# Cronograma e Compras responsivos para mobile

## Objetivo
Fazer as páginas `/cronograma` e `/compras` funcionarem bem em telas pequenas (telefone), sem rolagem horizontal da página inteira e com navegação confortável por toque.

## Mudanças

### Cronograma (`src/routes/cronograma.tsx` + `src/components/features/GanttChart.tsx`)
1. **Gantt no mobile**: manter rolagem horizontal apenas dentro do gráfico (já existe), mas reduzir a largura mínima no mobile (coluna de etapa ~150px em vez de 300px) para mostrar mais meses por tela, e adicionar uma dica visual sutil ("deslize para o lado") só no mobile.
2. **Ações do cabeçalho**: no mobile o seletor de visualização (Gantt/Linha do tempo/Lista) ocupa a linha inteira e o botão "Editar cronograma" vai para baixo em largura total; texto do botão pode abreviar para "Editar" em telas pequenas.
3. **Modo "Lista"**: envolver a tabela em contêiner com `overflow-x-auto` e `min-w` para rolar só a tabela, não a página.
4. **Linha do tempo e legenda**: já se adaptam; apenas garantir que os cartões da timeline quebrem em duas linhas no mobile (título + badge empilhados).

### Compras (`src/components/features/ComprasBoard.tsx` + `src/routes/compras.tsx`)
1. **Kanban no mobile**: substituir a grade fixa de 5 colunas (min-w 1100px com scroll lateral pouco descobrível) por um **carrossel de colunas com scroll-snap**: cada coluna ocupa ~85% da largura da tela, deslizando horizontalmente com toque, com indicador de progresso (pontos ou barra) mostrando em qual etapa do funil o usuário está. No desktop (`sm:`+), mantém a grade de 5 colunas atual.
2. **Cabeçalho**: botão "Nova solicitação" em largura total abaixo do título no mobile.
3. **Sheet de detalhes do pedido**: já é full-width no mobile; apenas garantir padding e rolagem adequados.

## Detalhes técnicos
- Apenas classes Tailwind responsivas (`sm:`, `md:`) e scroll-snap CSS; sem novas dependências.
- Arquivos alterados: `src/routes/cronograma.tsx`, `src/routes/compras.tsx`, `src/components/features/GanttChart.tsx`, `src/components/features/ComprasBoard.tsx` e possivelmente `PageHeader` (variante de ações empilhadas no mobile).
- Validação: type check + Playwright com viewport mobile (390px) navegando as duas páginas e alternando as visualizações do cronograma.
