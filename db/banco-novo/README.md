# Banco novo (Supabase próprio)

Esta pasta guarda o que só deve ser aplicado no **banco novo e vazio**, nunca no banco atual da Lovable.
Ela fica fora de `supabase/migrations` e de `drizzle/migrations` de propósito, para nenhuma ferramenta aplicá-la automaticamente.

## 1. Ordem de aplicação

Num projeto Supabase novo, pelo SQL Editor ou por `psql "$URL_DO_BANCO_NOVO" -v ON_ERROR_STOP=1 -f <arquivo>`:

1. `supabase/migrations/*.sql`, em ordem de nome (6 arquivos: estrutura, papéis, obras, Análise IA).
2. `drizzle/migrations/0000_…` até `0005_…`, em ordem (sincronização com a obra, documentos, estoque, edição manual, lease e tentativas).
3. `db/banco-novo/0001_seguranca_auth.sql`.

O passo 3 remove as políticas `tmp_anon_*` criadas nos passos 1 e 2. Ele roda numa transação e termina com uma autoverificação: se sobrar qualquer acesso anônimo, nada é aplicado.

Para conferir localmente, sem banco real: `bun run test:banco-novo` aplica tudo num Postgres em memória (PGlite) e testa anon, usuário sem papel, admin e usuário desativado.

## 2. Configuração do Supabase Auth

- **Authentication → Sign In / Providers → desligar "Allow new users to sign up".** O app não tem cadastro público: as contas são criadas pelo admin em Configurações → Usuários (`src/lib/equipe.functions.ts`, com a service role).
  Mesmo que o cadastro fique ligado por engano, uma conta sem papel só vê a tela "Acesso pendente", e as regras de acesso não liberam nenhum dado para ela.
- **URL Configuration**: em Site URL, a URL do app. Em Redirect URLs, `<url-do-app>/reset-password` (recuperação de senha).

## 3. Administrador inicial (procedimento seguro)

Ninguém vira admin por se cadastrar. A função `claim_first_admin()` foi removida.

1. Em **Authentication → Users → Add user**, crie o usuário do administrador com e-mail e senha e marque **Auto Confirm User**.
2. No **SQL Editor**, que roda como dono do banco, execute:
   ```sql
   select public.definir_admin_inicial('email-do-administrador@exemplo.com');
   ```
   A função só pode ser executada por quem administra o banco (`service_role`/postgres). Ela recusa e-mail não confirmado e usuário inexistente, e recusa qualquer nova chamada depois que já existe um admin.
3. Entre no app com essa conta e crie os demais usuários em Configurações → Usuários.

## 4. O que fica para depois

- **Agendamento da Análise IA**: depois que o app estiver publicado, aplique `db/banco-novo/0002_agendador_ia.sql`. Antes, crie no Vault (SQL Editor) os segredos `ia_processar_url` (URL pública do app, `https://…`) e `ia_processar_secret` (o mesmo valor de `IA_PROCESSAR_SECRET`); o arquivo recusa aplicar sem eles. O job `ia-processar` chama `POST <url-do-app>/api/public/ia/processar` a cada 2 minutos com `Authorization: Bearer …`. Sem o segredo correto, a rota responde 401. Sem o segredo configurado no servidor, responde 500 e nunca executa nada.
- **Tipos**: depois de aplicar tudo, regenerar `src/integrations/supabase/types.ts` a partir do banco novo (`supabase gen types typescript`).
