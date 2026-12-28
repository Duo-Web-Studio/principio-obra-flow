# Princípio

Crie uma demo navegável e visualmente refinada de um sistema de gestão de obras para a Princípio Construtora.

O sistema deve ter aparência premium, moderna, técnica e minimalista, mantendo a identidade visual da Princípio Construtora. A experiência deve ser extremamente simples, intuitiva, leve e fluida, mesmo tratando informações complexas de uma obra.

IMPORTANTE:
Esta é uma DEMO funcional para apresentação comercial. Não é necessário implementar integrações reais, IA real, leitura real de projetos ou backend complexo neste momento. Utilize dados simulados realistas e crie interações suficientes para que a apresentação pareça um produto real.

OBJETIVO DO SISTEMA

A plataforma será utilizada para transformar as informações dos projetos de uma obra em dados práticos para planejamento e execução.

A principal lógica do produto é conectar:

Projetos → Etapas → Serviços → Cronograma → Quantitativos → Materiais → Compras → Execução

Uma informação deve alimentar a outra.

O sistema não deve parecer apenas um software de cadastro.

Ele deve transmitir a sensação de uma plataforma inteligente que auxilia o responsável pela obra a entender:

• O que precisa ser executado;
• Quando precisa ser executado;
• Quais materiais serão necessários;
• Quanto material será necessário;
• Quando esses materiais serão necessários;
• O que já existe disponível;
• O que ainda precisa ser comprado;
• Como está o andamento da obra;
• Diferença entre planejado e realizado.

IDENTIDADE VISUAL

Utilize a identidade da Princípio Construtora.

Paleta principal:

Laranja Princípio: #FD5902
Preto: #050505
Grafite: #161616
Cinza estrutural: #292929
Cinza para textos: #8A8A8A
Branco: #FFFFFF
Off-white / concreto: #F3F2EF
Cinza claro: #D6D6D6

O laranja deve ser utilizado com moderação e propósito.

Utilizar principalmente em:

• Botões principais;
• Indicadores selecionados;
• Destaques;
• Percentuais;
• Barras de progresso;
• Alertas importantes;
• Pontos de gráficos;
• Elementos de interação.

Não deixar o sistema excessivamente laranja.

A base visual deve ser clara, sofisticada e neutra.

TIPOGRAFIA

Utilize:

Barlow Condensed 700/800:
• Títulos;
• Números grandes;
• KPIs;
• Percentuais;
• Chamadas principais.

Inter 400/500/600:
• Textos;
• Menus;
• Botões;
• Formulários;
• Tabelas;
• Informações técnicas.

DIREÇÃO DE DESIGN

O sistema deve transmitir:

Arquitetura
Engenharia
Organização
Precisão
Tecnologia
Confiança

Evitar aparência de ERP antigo ou software empresarial genérico.

Utilizar:

• Bordas arredondadas;
• Cards com border-radius entre 14px e 20px;
• Botões arredondados;
• Inputs modernos;
• Sombras extremamente sutis;
• Bordas cinza claras;
• Muito espaço em branco;
• Hierarquia visual clara;
• Ícones minimalistas;
• Microinterações;
• Hover suave;
• Transições entre 150ms e 300ms;
• Skeleton loaders em algumas ações;
• Feedback visual das interações.

A navegação deve ser extremamente fluida.

Evitar:

• Recarregamentos bruscos;
• Modais desnecessários;
• Excesso de campos em uma mesma tela;
• Tabelas gigantes;
• Informações visualmente poluídas.

Priorizar progressive disclosure.

Mostrar primeiro as informações importantes e permitir aprofundar detalhes quando necessário.

LAYOUT PRINCIPAL

Criar uma aplicação desktop-first, mas responsiva.

Sidebar lateral fixa e elegante.

No topo da sidebar:

Logo / nome:
PRINCÍPIO

Abaixo:

Visão Geral
Obras
Cronograma
Etapas
Materiais
Compras
Relatórios

Na parte inferior:

Configurações
Usuário

A sidebar deve possuir ícones minimalistas.

O item selecionado deve ter um fundo discreto e indicador laranja.

Adicionar opção de recolher a sidebar.

HEADER

Header superior simples contendo:

Nome da página
Breadcrumb quando necessário
Busca
Notificações
Avatar do usuário

Utilizar como usuário da demonstração:

Carlos Mendes
Engenheiro Responsável

OBRA DA DEMO

Criar uma obra fictícia realista.

Nome:

Residencial Aurora

Local:

Rio Verde - GO

Tipo:

Edifício Residencial

Área construída:

4.850 m²

Início:

10/08/2026

Previsão de conclusão:

15/07/2027

Responsável:

Eng. Carlos Mendes

Progresso geral:

32%

Status:

Em andamento

Criar dados suficientes para todas as telas.

TELA 1 — VISÃO GERAL

Criar um dashboard premium.

No topo:

Bom dia, Carlos.
Acompanhe o planejamento e execução das suas obras.

Adicionar seletor:

Residencial Aurora

Cards principais:

Progresso físico
32%

Prazo
Dentro do planejado

Custo previsto
R$ 3.480.000

Materiais previstos
R$ 1.240.000

Compras realizadas
R$ 486.500

Mostrar comparação:

Previsto: 34%
Executado: 32%

Adicionar gráfico de evolução física.

Exemplo:

Ago — 5%
Set — 12%
Out — 21%
Nov — 32%
Dez — previsão 42%

Adicionar card:

PRÓXIMAS ETAPAS

Alvenaria 2º pavimento
Início em 6 dias

Instalação elétrica térreo
Início em 12 dias

Impermeabilização cobertura
Início em 21 dias

Adicionar seção:

ATENÇÃO

Exemplo de alerta principal:

“Alvenaria do 2º pavimento inicia em 6 dias.”

Materiais necessários:

3.850 blocos cerâmicos
42 sacos de cimento
7,5 m³ de areia
36 sacos de argamassa

Em estoque:

1.200 blocos
18 sacos de cimento
2,5 m³ de areia
12 sacos de argamassa

Sistema deve destacar:

Necessidade de compra:

2.650 blocos
24 sacos de cimento
5 m³ de areia
24 sacos de argamassa

Adicionar botão:

Planejar compra

Esta é uma das principais informações da demo.

TELA 2 — OBRAS

Mostrar cards das obras.

Ter pelo menos 3 exemplos:

Residencial Aurora
32%
Em andamento

Edifício Horizonte
68%
Em andamento

Casa Vale Verde
100%
Concluída

Cada card deve mostrar:

Imagem arquitetônica genérica
Nome
Local
Progresso
Prazo
Responsável
Status

Adicionar botão:

Nova obra

Ao clicar, abrir modal elegante com:

Nome da obra
Local
Área construída
Data de início
Previsão de entrega
Responsável

Simular criação.

TELA 3 — DETALHES DA OBRA

Ao entrar em Residencial Aurora, criar header da obra com:

Residencial Aurora
Rio Verde - GO

32% concluído

Tabs:

Visão geral
Projetos
Etapas
Cronograma
Materiais
Compras

TELA 4 — PROJETOS

Criar uma área para alimentar o sistema com projetos da obra.

Título:

Projetos da obra

Descrição:

“Adicione os projetos que servirão como base para o planejamento da execução.”

Cards:

Projeto Arquitetônico
arquitetonico_residencial_aurora.pdf
Processado

Projeto Estrutural
estrutural_residencial_aurora.pdf
Processado

Projeto Elétrico
eletrico_residencial_aurora.pdf
Processado

Projeto Hidrossanitário
hidraulico_residencial_aurora.pdf
Processado

Criar área drag and drop:

Arraste um projeto aqui

ou

Selecionar arquivo

Aceitar visualmente:

PDF
DWG
IFC

Não implementar leitura real.

Ao fazer upload, simular processamento:

Enviando projeto...
Analisando informações...
Projeto processado.

Depois mostrar uma tela de resultado simulada:

“Informações identificadas”

Área construída
4.850 m²

Pavimentos
4

Ambientes identificados
38

Elementos estruturais
126

Serviços relacionados
27

Botão:

Revisar informações

Deixar claro visualmente que os dados podem ser revisados manualmente.

TELA 5 — ETAPAS DA OBRA

Esta tela é muito importante.

Criar título:

Etapas e serviços

Mostrar as etapas em cards expansíveis.

Exemplo:

01
Serviços preliminares
Concluído

02
Fundação
Concluído

03
Estrutura
78%

04
Alvenaria
34%

05
Instalações elétricas
12%

06
Instalações hidráulicas
8%

07
Cobertura
Não iniciado

08
Revestimentos
Não iniciado

09
Pintura
Não iniciado

10
Acabamentos
Não iniciado

Permitir:

Adicionar etapa
Editar etapa
Excluir etapa
Reordenar etapa via drag and drop

Isso precisa ficar muito claro na experiência.

Cada obra pode possuir etapas diferentes.

Ao expandir:

ETAPA
Alvenaria

Serviços:

Alvenaria térreo
100%

Alvenaria 1º pavimento
72%

Alvenaria 2º pavimento
0%

Cada serviço deve possuir:

Data início
Data final
Progresso
Responsável
Quantidade de serviço

Adicionar botão:

Adicionar serviço

TELA 6 — DETALHE DA ETAPA

Ao abrir:

Alvenaria — 2º pavimento

Mostrar:

Status
Planejado

Início:
08/12/2026

Término:
20/12/2026

Duração:
12 dias

Quantidade:
275 m²

Responsável:
Equipe de Alvenaria

Abaixo criar tabs:

Resumo
Materiais
Execução

MATERIAIS DA ETAPA

Criar tabela elegante:

Material
Quantidade prevista
Disponível
Necessidade

Bloco cerâmico
3.850 un
1.200 un
2.650 un

Cimento
42 sacos
18 sacos
24 sacos

Areia
7,5 m³
2,5 m³
5 m³

Argamassa
36 sacos
12 sacos
24 sacos

Adicionar CTA:

Planejar compra

Criar também informação:

Custo estimado dos materiais:
R$ 16.840

TELA 7 — CRONOGRAMA

Criar gráfico de Gantt moderno e visual.

Pode ser uma visualização personalizada.

Coluna esquerda:

Etapa
Responsável
Progresso

Linha horizontal:

Ago
Set
Out
Nov
Dez
Jan
Fev

Mostrar barras com duração das etapas.

Exemplo:

Serviços preliminares
Fundação
Estrutura
Alvenaria
Instalações
Cobertura
Revestimentos
Pintura
Acabamentos

Utilizar:

Cinza para etapas concluídas.
Laranja para etapa atual.
Cinza claro para futuras etapas.

Adicionar linha vertical:

HOJE

Ao passar o mouse sobre uma etapa, mostrar tooltip:

Alvenaria
21/11 — 18/01
34% concluído
Materiais previstos: R$ 92.400

Permitir clicar em qualquer etapa e abrir seus detalhes.

Adicionar botão:

Editar cronograma

Criar visão alternativa:

Linha do tempo
Lista

TELA 8 — MATERIAIS

Criar uma das telas principais do produto.

Título:

Planejamento de materiais

Filtros:

Todas as etapas
Próximos 7 dias
Próximos 15 dias
Próximos 30 dias

Criar cards:

Materiais previstos
R$ 1.240.000

Já comprados
R$ 486.500

Próximas necessidades
R$ 84.320

Materiais críticos
4

Criar tabela:

Material
Etapa
Necessário em
Previsto
Estoque
Comprar
Status

Bloco cerâmico
Alvenaria 2º pavimento
6 dias
3.850
1.200
2.650
Comprar

Cimento CP II
Alvenaria 2º pavimento
6 dias
42
18
24
Comprar

Cabo 2,5 mm
Instalação elétrica
12 dias
1.450 m
500 m
950 m
Planejar

Tubo PVC 50 mm
Instalação hidráulica
16 dias
280 m
300 m
0
Disponível

Criar chips de status:

Disponível
Planejar
Comprar
Comprado

Ao clicar em um material, abrir lateral drawer mostrando:

Nome
Etapas relacionadas
Quantidade prevista
Estoque
Consumo
Histórico de compras
Preço médio

TELA 9 — PREVISÃO DE CONSUMO

Criar gráfico mostrando consumo de alguns materiais ao longo do tempo.

Selecionar material:

Cimento CP II

Mostrar:

Estoque atual:
128 sacos

Consumo previsto próximos 30 dias:
86 sacos

Estoque estimado:
42 sacos

Estoque mínimo:
50 sacos

Exibir alerta:

“Com o consumo previsto, o estoque ficará abaixo do mínimo em aproximadamente 24 dias.”

Adicionar:

Planejar reposição

Mostrar gráfico:

Estoque
Consumo previsto
Estoque mínimo

TELA 10 — COMPRAS

Título:

Planejamento de compras

Criar kanban simples:

Necessidade identificada
Cotação
Aprovado
Comprado
Recebido

Criar pedidos exemplo.

Pedido #023

Alvenaria 2º pavimento

3.850 blocos
42 cimento
7,5 m³ areia

Necessário até:
05/12

Status:
Cotação

Outro exemplo:

Pedido #021

Instalação elétrica

Cabos
Eletrodutos
Caixas

Status:
Comprado

Ao abrir uma compra:

Materiais
Quantidades
Fornecedor
Valor
Data prevista
Status

Simular fornecedores:

Constrular
R$ 14.820

Casa do Construtor
R$ 15.240

Center Material
R$ 14.570

Destacar:

Melhor preço

Center Material
R$ 14.570

Botão:

Aprovar compra

TELA 11 — ACOMPANHAMENTO DA EXECUÇÃO

Criar página:

Acompanhamento

Mostrar:

Planejado
34%

Executado
32%

Diferença
-2%

Criar linha de progresso.

Mostrar etapas.

Estrutura
Previsto 80%
Realizado 78%

Alvenaria
Previsto 38%
Realizado 34%

Instalações
Previsto 12%
Realizado 12%

Adicionar opção:

Atualizar andamento

Ao clicar, abrir modal:

Etapa
Serviço
Percentual concluído
Quantidade executada
Observação
Adicionar foto

Simular atualização.

TELA 12 — PREVISTO X REALIZADO

Criar seção específica para materiais.

Exemplo:

Cimento

Previsto:
320 sacos

Consumido:
342 sacos

Diferença:
+22

+6,8%

Mostrar alerta discreto:

“Consumo acima do previsto.”

Blocos:

Previsto:
12.000

Consumido:
11.450

Diferença:
-550

Mostrar tendência visual.

TELA 13 — RELATÓRIOS

Criar cards:

Relatório de andamento da obra

Relatório de materiais

Relatório de compras

Relatório previsto x realizado

Relatório financeiro da obra

Adicionar botões:

Visualizar

Exportar PDF

Não é necessário gerar PDF real.

INTERAÇÃO PRINCIPAL DA DEMO

Criar uma experiência específica para apresentação.

No dashboard deve existir um alerta:

“Alvenaria do 2º pavimento começa em 6 dias.”

Ao clicar:

Abrir etapa.

Mostrar:

Materiais necessários.

Depois:

Mostrar estoque.

Depois:

Mostrar necessidade de compra.

Depois:

Botão:

Planejar compra.

Ao clicar:

Criar automaticamente uma solicitação de compra com os materiais faltantes.

Mostrar feedback:

“Solicitação de compra criada.”

Depois levar para:

Compras.

Esse fluxo deve parecer extremamente natural.

A intenção é mostrar claramente:

Cronograma → Etapa → Material → Estoque → Compra

SMART INSIGHTS

Adicionar pequenos insights automáticos ao sistema.

Não precisa usar IA real.

Exemplos:

“4 materiais precisam ser comprados nos próximos 15 dias.”

“A etapa de alvenaria possui 68% dos materiais necessários disponíveis.”

“O estoque de cimento pode atingir o nível mínimo em 24 dias.”

“A obra está 2% abaixo do avanço físico previsto.”

Criar um card:

Insights da obra

Utilizar ícone discreto.

Não transformar o produto em chatbot.

A inteligência deve aparecer integrada à interface.

BUSCA RÁPIDA

Criar busca global.

Placeholder:

Buscar etapa, serviço, material ou compra...

Simular resultados:

Alvenaria 2º pavimento
Etapa

Cimento CP II
Material

Pedido #023
Compra

UX

Priorizar extrema facilidade de uso.

O usuário deve conseguir entender onde está e o que fazer sem treinamento.

Utilizar:

Breadcrumbs
Feedback visual
Empty states
Tooltips
Confirmações suaves
Toasts
Drawers
Filtros simples
Busca rápida

Evitar menus escondidos demais.

As ações principais devem estar visíveis.

RESPONSIVIDADE

Desktop será a prioridade.

Também adaptar para tablet.

No celular, permitir principalmente:

Dashboard
Consultar cronograma
Consultar materiais
Atualizar andamento
Adicionar foto
Visualizar alertas

ANIMAÇÕES

Adicionar microanimações suaves.

Exemplos:

Cards entrando com fade + leve translateY.

Barras de progresso animando quando a tela carrega.

Contadores de KPI animando.

Sidebar deslizando suavemente.

Hover dos cards com leve elevação.

Modais com scale + fade.

Nunca exagerar.

O sistema deve parecer rápido.

COMPONENTES

Criar componentes reutilizáveis:

Sidebar
Header
PageHeader
StatCard
ProgressCard
AlertCard
ProjectCard
StageCard
MaterialTable
StatusBadge
ProgressBar
GanttChart
PurchaseCard
InsightCard
Modal
Drawer
Toast
FileUpload

TECNOLOGIA

Utilizar uma stack moderna.

Preferencial:

React
TypeScript
Tailwind CSS
shadcn/ui
Lucide Icons

Utilizar componentes bem estruturados e reutilizáveis.

Criar dados mockados em arquivos separados.

A aplicação deve ser navegável.

Não criar páginas estáticas independentes.

Criar rotas reais entre as telas.

IMPORTANTE SOBRE A DEMO

A demo deve parecer um software real sendo utilizado pela construtora.

Evitar lorem ipsum.

Utilizar textos, valores, materiais, datas e dados realistas da construção civil.

O produto precisa transmitir que existe inteligência entre as informações.

Não queremos apenas telas bonitas.

Queremos mostrar claramente que:

O cronograma identifica qual etapa acontecerá.

A etapa identifica quais serviços serão executados.

Os serviços possuem materiais relacionados.

Os materiais possuem quantitativos.

O sistema compara quantitativo com estoque.

O sistema identifica o que falta.

O sistema recomenda o planejamento de compra.

A execução atualiza o andamento.

O andamento influencia o planejamento futuro.

RESULTADO VISUAL ESPERADO

Imagine uma mistura entre:

Software SaaS premium moderno
Dashboard de engenharia
Gestão de projetos
Arquitetura minimalista
Experiência semelhante a produtos modernos como Linear, Notion e ferramentas SaaS premium.

Porém mantendo personalidade própria da Princípio Construtora.

Não copiar interfaces existentes.

Criar uma identidade própria.

O resultado deve ser sofisticado, extremamente limpo, com bastante respiro visual, bordas arredondadas, navegação rápida, informações bem organizadas e foco absoluto em facilidade de uso.

A primeira impressão deve ser:

“Consigo enxergar minha obra inteira e entender rapidamente o que preciso fazer agora e o que preciso preparar para as próximas etapas.”

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://principio-obra-flow.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/896eb49e-46ce-4056-b21d-770f1b2d26f9).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Rodar localmente no Mac

Requisitos, instalados só no seu usuário e sem `sudo`:

```sh
curl -fsSL https://bun.sh/install | bash                                         # Bun → ~/.bun
curl -fsSo- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash # nvm → ~/.nvm
nvm install 22                                                                     # Node 22 LTS
```

Abra um terminal novo para carregar o PATH e rode:

```sh
bun install                 # usa bun.lock (não altere com npm)
cp .env.example .env        # preencha com o Supabase NOVO; o .env nunca vai para o Git
bun run dev                 # http://localhost:8080
bun run test                # testes unitários (Vitest)
bun run test:banco-novo     # verifica as migrações + segurança num Postgres em memória (sem banco real)
bun run typecheck           # checagem de tipos
bun run build               # build de produção em .output/ (não faz deploy)
bun run start               # roda o build de produção (Node 22) em http://localhost:3000
```

O banco novo e o administrador inicial estão descritos em [db/banco-novo/README.md](db/banco-novo/README.md).

## Publicar fora da Lovable

O build não depende mais da Lovable. A configuração do Vite fica em [vite.config.ts](vite.config.ts), e os pacotes vêm do registro público do npm ([bunfig.toml](bunfig.toml)).
Por padrão, o build gera um servidor Node em `.output/` (preset `node-server` do Nitro).

**Hospedagem com Node (Render, Railway, Fly.io, VPS, Docker):**

| Etapa | Comando |
|---|---|
| Instalação | `bun install --frozen-lockfile` |
| Build | `bun run build` |
| Início | `node .output/server/index.mjs` (ou `bun run start`) |
| Versão do Node | 22 |

O servidor escuta em `PORT` (padrão 3000) e `HOST`. Os arquivos de `/assets/*` já saem com cache longo (`immutable`).

**Cloudflare Workers (hospedagem escolhida):**

- **Plano:** Workers Paid (US$ 5/mês). O plano grátis limita cada pedido a 10 ms de CPU, pouco para montar as páginas; o pago dá 30 s de CPU por pedido. Esperar a resposta da IA não conta como CPU.
- **Criar:** no painel da Cloudflare, Workers & Pages → Create → Import a repository → `Duo-Web-Studio/principio-obra-flow`, na branch que vai para o ar.

| Campo | Valor |
|---|---|
| Build command | `bun run build:cloudflare` |
| Deploy command | `npx wrangler@4 deploy` |
| Diretório raiz | `/` |
| Variáveis de build | `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` |
| Variáveis do Worker (texto) | `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `OPENAI_MODELO_AVANCADO`, `OPENAI_MODELO_RAPIDO` |
| Segredos do Worker (Encrypt) | `SUPABASE_SERVICE_ROLE_KEY`, `IA_PROCESSAR_SECRET`, `OPENAI_API_KEY` |

O build gera `.output/server/wrangler.json` (Worker `principio-obra-flow`, `nodejs_compat`), e `wrangler deploy` o encontra sozinho.
Para testar o mesmo build no Mac: `bun run build:cloudflare`, crie `.output/server/.dev.vars` com as variáveis acima (formato `CHAVE=valor`, fora do Git) e rode `npx wrangler@4 dev` dentro de `.output/server`.
O agendador da IA ([0002_agendador_ia.sql](db/banco-novo/0002_agendador_ia.sql)) chama a rota com prazo de 10 min, porque um Worker é cancelado se quem chamou desistir no meio de um passo da IA.

**Vercel ou Netlify:** o destino é detectado sozinho no build da plataforma. Para forçar outro destino, defina `NITRO_PRESET` (por exemplo `vercel` ou `netlify`) no ambiente de build.

**Variáveis na hospedagem** (valores do Supabase novo, em Project Settings → API Keys; modelo em [.env.example](.env.example)):

| Variável | Quando é lida | Obrigatória | Segredo |
|---|---|---|---|
| `VITE_SUPABASE_URL` | build | sim | não |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | build | sim | não (é pública) |
| `SUPABASE_URL` | execução | sim | não |
| `SUPABASE_PUBLISHABLE_KEY` | execução | sim | não (é pública) |
| `SUPABASE_SERVICE_ROLE_KEY` | execução | sim (criação de usuários) | **sim** |
| `IA_PROCESSAR_SECRET` | execução | fase da IA | **sim** |
| `OPENAI_API_KEY`, `OPENAI_MODELO_*` | execução | fase da IA | **sim** (a chave) |
| `PORT`, `HOST`, `NITRO_PRESET` | execução / build | não | não |

As variáveis `VITE_*` vão para o código do navegador **no momento do build**: elas precisam existir na etapa de build, e qualquer mudança exige um novo build.
Segredos nunca recebem o prefixo `VITE_` e nunca entram no Git. Configure-os só no painel da hospedagem.
Sem `IA_PROCESSAR_SECRET`, a rota `/api/public/ia/processar` responde 500 e não executa nada. Isso é esperado até a fase da IA.

**Supabase Auth do projeto novo:** em URL Configuration, use a URL publicada como Site URL e adicione `<url-publicada>/reset-password` às Redirect URLs (ver [db/banco-novo/README.md](db/banco-novo/README.md)).
