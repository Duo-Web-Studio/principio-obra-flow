# Sistema real — Fase 1: Login, Obras, Etapas e Cronograma

Primeira fase saindo da demo: dados salvos de verdade, acesso restrito à equipe interna, começando vazio. O visual atual é mantido.

## O que muda para o usuário

- **Login obrigatório** (e-mail e senha). Sem cadastro público: o administrador cria as contas da equipe.
- **Dois perfis separados**:
  - **Administrador** — acesso total: cria/edita obras, etapas, serviços, cronograma e gerencia usuários.
  - **Compras** — acessa apenas a área de compras (menu reduzido); Obras/Etapas/Cronograma ficam só para leitura ou ocultos.
- **Tela "Usuários"** em Configurações (só admin): convidar pessoa, definir perfil, desativar.
- **Obras reais**: cadastrar, editar, arquivar; foto de capa enviada pelo usuário.
- **Etapas e serviços reais** por obra: criar, editar, excluir, reordenar arrastando; serviços com datas, responsável, quantidade e andamento.
- **Cronograma real**: Gantt, linha do tempo e lista calculados a partir das datas cadastradas; percentuais e "previsto x executado" calculados automaticamente.
- **Visão Geral** passa a mostrar números reais da obra selecionada (sem dados inventados).
- Sistema começa vazio, com telas de "nenhuma obra ainda — cadastrar primeira obra".

## Fica para as próximas fases (continua como demo por enquanto)

Materiais/estoque, Compras e Notas Fiscais, Acompanhamento com fotos, Relatórios e Análise de Projetos IA. Serão ligados aos dados reais um a um nas fases seguintes.

## Primeiro acesso

Após a publicação, o primeiro usuário cadastrado vira administrador; depois disso o cadastro público é fechado.

## Detalhes técnicos

- Ativar Lovable Cloud; habilitar autenticação por e-mail/senha.
- Tabelas: `profiles`, `user_roles` (enum `app_role`: admin, compras) com `has_role()` security definer, `obras`, `etapas` (obra_id, ordem), `servicos` (etapa_id, datas, progresso, responsável, quantidade/unidade). GRANTs + RLS: equipe autenticada lê; escrita só admin; `compras` sem escrita em obras.
- Bucket de armazenamento para capas das obras.
- Rotas protegidas sob `_authenticated/` (gate gerenciado), página pública `/auth`; menu filtrado por perfil; saída com limpeza de cache.
- Server functions com `requireSupabaseAuth` para leituras/escritas; criação de usuários pelo admin via função privilegiada que verifica o perfil antes.
- Substituir `demo-store`/`mock.ts` nas telas de Obras, Detalhe da obra, Etapas, Cronograma e Visão Geral por TanStack Query (loader + `useSuspenseQuery`). Demais módulos seguem com mocks até suas fases.
- Registrar decisões de arquitetura em `AGENTS.md`.
