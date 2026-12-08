-- =====================================================================================
-- SEGURANÇA DO BANCO NOVO (Supabase próprio, fora da Lovable)
--
-- NÃO aplicar no banco atual da Lovable. Este arquivo fica fora de supabase/migrations e de
-- drizzle/migrations de propósito, para nenhuma ferramenta aplicá-lo automaticamente.
--
-- Pré-requisito: supabase/migrations/* e drizzle/migrations/0000…0005 já aplicadas no banco
-- novo, nessa ordem (ver db/banco-novo/README.md).
--
-- O que faz:
--   1. Remove todas as políticas temporárias tmp_anon_* (tabelas e arquivos).
--   2. Tira do papel anon qualquer acesso às tabelas e funções do sistema.
--   3. Acaba com o "primeiro cadastro vira administrador" (claim_first_admin).
--   4. Cria definir_admin_inicial(email), executável só por quem administra o banco.
--   5. Usuário comum só altera o próprio nome (não se reativa nem troca e-mail).
--   6. Garante os buckets de arquivos como privados.
--   7. Confere o resultado e aborta tudo se algo ficou aberto.
-- =====================================================================================

BEGIN;

-- 1. Políticas temporárias de acesso anônimo --------------------------------------------
DO $$
DECLARE p record;
BEGIN
  FOR p IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname IN ('public', 'storage') AND policyname LIKE 'tmp\_anon\_%'
  LOOP
    EXECUTE format('DROP POLICY %I ON %I.%I', p.policyname, p.schemaname, p.tablename);
  END LOOP;
END $$;

-- 2. Papel anon sem acesso ao sistema --------------------------------------------------
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM anon, PUBLIC;

-- Objetos criados no futuro por este papel também não ficam abertos para anon/PUBLIC.
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM anon;
ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

-- Funções usadas pelas políticas e pelo app continuam disponíveis para usuários logados.
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_team_member(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_exists() TO authenticated, service_role;

-- 3. Fim do "primeiro usuário logado vira admin" ---------------------------------------
DROP FUNCTION IF EXISTS public.claim_first_admin();

-- 4. Administrador inicial: só por quem tem acesso administrativo ao banco ---------------
-- Uso (SQL Editor do Supabase, depois de criar o usuário em Authentication → Users):
--   select public.definir_admin_inicial('email-do-administrador@exemplo.com');
CREATE OR REPLACE FUNCTION public.definir_admin_inicial(_email text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  _uid uuid;
  _confirmado timestamptz;
  _nome text;
BEGIN
  PERFORM pg_advisory_xact_lock(424242);

  IF EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin') THEN
    RAISE EXCEPTION 'Já existe um administrador. Novos usuários são criados em Configurações → Usuários.';
  END IF;

  SELECT u.id, u.email_confirmed_at, coalesce(u.raw_user_meta_data->>'nome', '')
    INTO _uid, _confirmado, _nome
  FROM auth.users u
  WHERE lower(u.email) = lower(trim(_email));

  IF _uid IS NULL THEN
    RAISE EXCEPTION 'Usuário % não encontrado em auth.users. Crie-o primeiro no painel do Supabase.', _email;
  END IF;
  IF _confirmado IS NULL THEN
    RAISE EXCEPTION 'O e-mail de % ainda não foi confirmado.', _email;
  END IF;

  INSERT INTO public.profiles (id, nome, email, ativo)
  VALUES (_uid, _nome, lower(trim(_email)), true)
  ON CONFLICT (id) DO UPDATE SET ativo = true;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (_uid, 'admin')
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN _uid;
END $$;

REVOKE ALL ON FUNCTION public.definir_admin_inicial(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.definir_admin_inicial(text) TO service_role;

-- 5. Perfil: usuário altera apenas o próprio nome --------------------------------------
-- (ativar/desativar e papéis passam por src/lib/equipe.functions.ts, com service_role)
-- O padrão do Supabase concede ALL em toda tabela nova do public a authenticated; o GRANT SELECT das
-- migrações não restringe nada. Papéis e perfis só são escritos pelo servidor (service_role).
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.user_roles FROM authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.profiles FROM authenticated;
GRANT UPDATE (nome) ON public.profiles TO authenticated;
-- TRUNCATE ignora RLS: nenhum usuário do app precisa dele (nem de REFERENCES/TRIGGER).
REVOKE TRUNCATE, REFERENCES, TRIGGER ON ALL TABLES IN SCHEMA public FROM authenticated;

-- 6. Buckets de arquivos privados ------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('obras-capas', 'obras-capas', false), ('projetos', 'projetos', false)
ON CONFLICT (id) DO UPDATE SET public = false;

-- 7. Autoverificação: aborta a transação se algo continuar aberto -----------------------
DO $$
DECLARE n int;
BEGIN
  SELECT count(*) INTO n FROM pg_policies
  WHERE schemaname IN ('public', 'storage')
    AND (policyname LIKE 'tmp\_anon\_%' OR roles && ARRAY['anon', 'public']::name[]);
  IF n > 0 THEN RAISE EXCEPTION 'Ainda há % política(s) para anon/public', n; END IF;

  -- has_*_privilege considera também grants a PUBLIC e por coluna.
  SELECT count(*) INTO n FROM pg_class c JOIN pg_namespace s ON s.oid = c.relnamespace
  WHERE s.nspname = 'public' AND c.relkind IN ('r', 'v', 'm', 'p', 'f')
    AND (has_table_privilege('anon', c.oid, 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
         OR has_any_column_privilege('anon', c.oid, 'SELECT, INSERT, UPDATE, REFERENCES'));
  IF n > 0 THEN RAISE EXCEPTION 'anon ainda acessa % tabela(s) do public', n; END IF;

  SELECT count(*) INTO n FROM pg_class c JOIN pg_namespace s ON s.oid = c.relnamespace
  WHERE s.nspname = 'public' AND c.relkind IN ('r', 'p') AND NOT c.relrowsecurity;
  IF n > 0 THEN RAISE EXCEPTION '% tabela(s) do public sem RLS', n; END IF;

  SELECT count(*) INTO n FROM pg_class c JOIN pg_namespace s ON s.oid = c.relnamespace
  WHERE s.nspname = 'public' AND c.relkind IN ('r', 'p')
    AND has_table_privilege('authenticated', c.oid, 'TRUNCATE');
  IF n > 0 THEN RAISE EXCEPTION 'authenticated ainda pode TRUNCATE (ignora RLS) em % tabela(s)', n; END IF;

  IF has_table_privilege('authenticated', 'public.user_roles', 'INSERT, UPDATE, DELETE, TRUNCATE') THEN
    RAISE EXCEPTION 'authenticated não pode alterar user_roles (papéis só via service_role)';
  END IF;
  IF has_table_privilege('authenticated', 'public.profiles', 'INSERT, DELETE, TRUNCATE')
     OR has_column_privilege('authenticated', 'public.profiles', 'ativo', 'UPDATE')
     OR has_column_privilege('authenticated', 'public.profiles', 'email', 'UPDATE') THEN
    RAISE EXCEPTION 'authenticated só pode alterar profiles.nome';
  END IF;

  SELECT count(*) INTO n FROM pg_proc p JOIN pg_namespace s ON s.oid = p.pronamespace
  WHERE s.nspname = 'public' AND has_function_privilege('anon', p.oid, 'EXECUTE');
  IF n > 0 THEN RAISE EXCEPTION 'anon ainda executa % função(ões) do public', n; END IF;

  IF has_function_privilege('authenticated', 'public.definir_admin_inicial(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'definir_admin_inicial não pode ser executável por authenticated';
  END IF;

  IF EXISTS (SELECT 1 FROM storage.buckets WHERE id IN ('obras-capas', 'projetos') AND public) THEN
    RAISE EXCEPTION 'Bucket de arquivos ainda está público';
  END IF;
END $$;

COMMIT;
