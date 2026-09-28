# Desabilitar o login temporariamente

## O que muda
- O sistema abre direto na Visão Geral, sem pedir e-mail e senha.
- Todas as telas ficam acessíveis, como administrador (acesso total).
- O botão "Sair" e a tela Usuários ficam ocultos enquanto o login estiver desligado.
- Obras, etapas, serviços e cronograma continuam salvos de verdade.
- Nada é apagado: o login pode ser religado depois com uma única mudança.

## Aviso importante
Com o login desligado, qualquer pessoa com o link do site pode ver e alterar as obras. Recomendado apenas durante a fase de testes.

## Detalhes técnicos
- Criar a flag `AUTH_DISABLED = true` em `src/lib/auth-config.ts`.
- `_authenticated/route.tsx`: com a flag ativa, pular a verificação da sessão e o redirecionamento; retornar uma sessão fictícia `{ role: "admin", nome: "Visitante" }`.
- `/auth` redireciona para `/` quando a flag está ativa.
- Sidebar/Header: esconder Sair, mostrar "Visitante"; Configurações esconde Usuários e Alterar senha.
- Migração temporária: policies de SELECT/INSERT/UPDATE/DELETE para `anon` em `obras`, `etapas`, `servicos` e no bucket `obras-capas`, com GRANTs para anon. Marcadas como temporárias para remoção ao religar o login.
- Atualizar a regra em `AGENTS.md` sobre as rotas públicas.
