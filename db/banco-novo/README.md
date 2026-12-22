# Banco novo (Supabase próprio)

Esta pasta guarda o que só deve ser aplicado no **banco novo e vazio**, nunca no banco atual da Lovable.
Ela fica fora de `supabase/migrations` e de `drizzle/migrations` de propósito, para nenhuma ferramenta aplicá-la automaticamente.

## 1. Ordem de aplicação

**Use o arquivo único `db/banco-novo/banco-novo-completo.sql`.** Aplique pelo SQL Editor ou por `psql "$URL_DO_BANCO_NOVO" -v ON_ERROR_STOP=1 -f db/banco-novo/banco-novo-completo.sql`.
Ele é gerado por `bun run banco-novo:montar` e junta, numa **única transação**, os arquivos abaixo na ordem correta:

1. `supabase/migrations/*.sql`, em ordem de nome (6 arquivos: estrutura, papéis, obras, Análise IA).
2. `drizzle/migrations/0000_…` até `0005_…`, em ordem (sincronização com a obra, documentos, estoque, edição manual, lease e tentativas).
3. `db/banco-novo/0001_seguranca_auth.sql`.

Os passos 1 e 2 criam as políticas `tmp_anon_*` e o `claim_first_admin()` herdados da Lovable. O passo 3 remove tudo isso.
No arquivo único, os três passos entram juntos ou nenhum entra. Por isso o banco nunca fica com esses acessos abertos.
O arquivo começa com uma trava: recusa qualquer banco que já tenha tabelas em `public`, como o banco da Lovable.
Ele termina com a autoverificação do passo 3. Se sobrar acesso anônimo, grant de escrita em `user_roles`/`profiles`, `TRUNCATE` para `authenticated`, tabela sem RLS ou bucket público, nada é aplicado.
Não edite o arquivo único à mão: altere as fontes e rode `bun run banco-novo:montar`.

Para conferir localmente, sem banco real, rode `bun run test:banco-novo`. Ele aplica os arquivos um a um num Postgres em memória (PGlite) e testa anon, usuário sem papel, admin e usuário desativado.
Depois aplica o arquivo único num banco vazio e confere se o resultado é idêntico: tabelas, políticas, grants, funções e buckets.
Também confere se o arquivo único está atualizado e se a trava recusa um banco já populado.

Depois de aplicar, as ferramentas de migração (`supabase db push`, `drizzle-kit migrate`) não sabem que essas migrações já rodaram. Não as use neste banco sem antes registrar o histórico. Se rodarem, o primeiro comando falha, porque os objetos já existem, e nada é reaplicado.

## 1.1 Compras e notas fiscais (`0003_compras.sql`)

Aplique **uma vez**, depois do arquivo único, pelo SQL Editor ou por `psql "$URL_DO_BANCO_NOVO" -v ON_ERROR_STOP=1 -f db/banco-novo/0003_compras.sql`.
Cria `fornecedores`, `compras` (código `CMP-00001` automático), `compra_itens`, `notas_fiscais`, `compra_documentos`, `compra_historico` e o bucket privado `compras-docs`.
Só a equipe ativa (admin ou compras) lê e grava; anon não acessa nada; obra com compras não pode ser apagada.
Roda numa transação com trava (recusa banco sem a 0001 e segunda aplicação) e autoverificação. `bun run test:banco-novo` também a testa.

## 1.2 Levantamento manual de materiais (`0004_levantamento_manual.sql`)

Aplique **uma vez**, depois do arquivo único (independe da 0003). Acrescenta a `obra_materiais_previstos` as colunas `servico_id`, `memoria_calculo`, `perda` e `editado_manual`, para o levantamento de materiais e quantitativos ser feito à mão, além da Análise IA.
Linhas manuais têm `origem_analise_id` nulo e nunca são apagadas pela sincronização da análise; uma linha da IA ajustada à mão vira manual (mantém `origem_ref`) e a sincronização não a recria por cima. Escrita continua só para admin.

## 1.3 Consumo de materiais por serviço (`0005_consumo_servico.sql`)

Aplique **uma vez**, depois do arquivo único. `estoque_movimentos` ganha `servico_id` e o tipo `descarte` (além de `entrada`/`saida`): cada uso de material num serviço é uma saída ligada ao serviço, e a perda é um descarte, que sai do estoque sem atender a necessidade.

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
