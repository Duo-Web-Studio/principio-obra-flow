-- =====================================================================
-- Compras e notas fiscais — SOMENTE para o Supabase NOVO.
-- Aplique uma única vez, depois de banco-novo-completo.sql (que já inclui a 0001).
-- Tudo roda numa transação: se qualquer passo ou a autoverificação falhar,
-- nada fica aplicado.
--
-- Cria: fornecedores, compras, compra_itens, notas_fiscais, compra_documentos,
-- compra_historico e o bucket privado compras-docs.
-- Acesso: só a equipe ativa (admin ou compras, via is_team_member) lê e grava;
-- anon não acessa nada. Setor, categoria e centro de custo são listas fixas no
-- app (src/lib/compras-config.ts). O valor total da compra é calculado dos itens,
-- nunca gravado.
-- =====================================================================

BEGIN;

DO $$
BEGIN
  IF to_regprocedure('public.definir_admin_inicial(text)') IS NULL THEN
    RAISE EXCEPTION 'Aplique antes banco-novo-completo.sql (0001_seguranca_auth.sql).';
  END IF;
  IF to_regclass('public.compras') IS NOT NULL THEN
    RAISE EXCEPTION 'As tabelas de compras já existem: este arquivo já foi aplicado.';
  END IF;
END $$;

-- 1. Tabelas ---------------------------------------------------------------------------
CREATE TABLE public.fornecedores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL CHECK (length(btrim(nome)) > 0),
  cnpj text NOT NULL DEFAULT '',
  telefone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE SEQUENCE public.compras_codigo_seq;

CREATE TABLE public.compras (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo text NOT NULL UNIQUE DEFAULT ('CMP-' || lpad(nextval('public.compras_codigo_seq')::text, 5, '0')),
  obra_id uuid NOT NULL REFERENCES public.obras(id) ON DELETE RESTRICT,
  fornecedor_id uuid NOT NULL REFERENCES public.fornecedores(id) ON DELETE RESTRICT,
  setor text NOT NULL,
  categoria text NOT NULL,
  descricao text NOT NULL CHECK (length(btrim(descricao)) > 0),
  data_compra date NOT NULL DEFAULT current_date,
  desconto numeric NOT NULL DEFAULT 0 CHECK (desconto >= 0),
  frete numeric NOT NULL DEFAULT 0 CHECK (frete >= 0),
  outros_custos numeric NOT NULL DEFAULT 0 CHECK (outros_custos >= 0),
  forma_pagamento text NOT NULL DEFAULT 'Pix'
    CHECK (forma_pagamento IN ('Pix','Boleto','Transferência','Cartão','Dinheiro','Parcelado','Outros')),
  status text NOT NULL DEFAULT 'Solicitada'
    CHECK (status IN ('Solicitada','Aprovada','Comprada','Aguardando entrega','Entregue','Pago','Cancelada')),
  numero_nota text,
  numero_pedido text,
  centro_custo text,
  etapa_id uuid REFERENCES public.etapas(id) ON DELETE SET NULL,
  observacoes text NOT NULL DEFAULT '',
  created_by uuid DEFAULT auth.uid(),
  created_by_nome text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX compras_obra_idx ON public.compras(obra_id, data_compra DESC);
CREATE INDEX compras_fornecedor_idx ON public.compras(fornecedor_id);
CREATE INDEX compras_etapa_idx ON public.compras(etapa_id);

CREATE TABLE public.compra_itens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  compra_id uuid NOT NULL REFERENCES public.compras(id) ON DELETE CASCADE,
  ordem int NOT NULL DEFAULT 0,
  descricao text NOT NULL CHECK (length(btrim(descricao)) > 0),
  quantidade numeric NOT NULL CHECK (quantidade > 0),
  unidade text NOT NULL DEFAULT 'un',
  preco_unitario numeric NOT NULL DEFAULT 0 CHECK (preco_unitario >= 0)
);
CREATE INDEX compra_itens_compra_idx ON public.compra_itens(compra_id, ordem);

CREATE TABLE public.notas_fiscais (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  compra_id uuid REFERENCES public.compras(id) ON DELETE SET NULL,
  obra_id uuid NOT NULL REFERENCES public.obras(id) ON DELETE RESTRICT,
  fornecedor_id uuid NOT NULL REFERENCES public.fornecedores(id) ON DELETE RESTRICT,
  setor text NOT NULL,
  categoria text NOT NULL,
  numero text NOT NULL CHECK (length(btrim(numero)) > 0),
  data_emissao date NOT NULL DEFAULT current_date,
  valor numeric NOT NULL CHECK (valor >= 0),
  status text NOT NULL DEFAULT 'Arquivada'
    CHECK (status IN ('Arquivada','Pendente','Vinculada','Sem comprovante','Pagamento pendente','Conferida')),
  arquivo_path text,
  arquivo_nome text NOT NULL DEFAULT '',
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notas_fiscais_obra_idx ON public.notas_fiscais(obra_id, data_emissao DESC);
CREATE INDEX notas_fiscais_compra_idx ON public.notas_fiscais(compra_id);
CREATE INDEX notas_fiscais_fornecedor_idx ON public.notas_fiscais(fornecedor_id);

CREATE TABLE public.compra_documentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  compra_id uuid REFERENCES public.compras(id) ON DELETE CASCADE,
  nota_id uuid REFERENCES public.notas_fiscais(id) ON DELETE CASCADE,
  tipo text NOT NULL CHECK (tipo IN ('Nota fiscal','DANFE','Boleto','Comprovante de pagamento','Pedido de compra',
                                     'Orçamento','Recibo','Contrato','Comprovante de entrega')),
  nome text NOT NULL,
  arquivo_path text NOT NULL,
  tamanho bigint NOT NULL DEFAULT 0,
  enviado_por_nome text NOT NULL DEFAULT '',
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (compra_id IS NOT NULL OR nota_id IS NOT NULL)
);
CREATE INDEX compra_documentos_compra_idx ON public.compra_documentos(compra_id);
CREATE INDEX compra_documentos_nota_idx ON public.compra_documentos(nota_id);

CREATE TABLE public.compra_historico (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  compra_id uuid NOT NULL REFERENCES public.compras(id) ON DELETE CASCADE,
  usuario_nome text NOT NULL DEFAULT '',
  descricao text NOT NULL,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX compra_historico_compra_idx ON public.compra_historico(compra_id, created_at DESC);

-- 2. Permissões: equipe ativa lê e grava; anon nada; sem TRUNCATE (ignora RLS) -----------
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['fornecedores','compras','compra_itens','notas_fiscais','compra_documentos','compra_historico'] LOOP
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, PUBLIC', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM authenticated', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY "Equipe gerencia %s" ON public.%I FOR ALL TO authenticated USING (public.is_team_member(auth.uid())) WITH CHECK (public.is_team_member(auth.uid()))', t, t);
  END LOOP;
END $$;
REVOKE ALL ON SEQUENCE public.compras_codigo_seq FROM anon, PUBLIC;
GRANT USAGE, SELECT ON SEQUENCE public.compras_codigo_seq TO authenticated, service_role;

-- 3. Bucket privado para notas e comprovantes -------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('compras-docs', 'compras-docs', false)
ON CONFLICT (id) DO UPDATE SET public = false;

CREATE POLICY "Equipe vê documentos de compras" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'compras-docs' AND public.is_team_member(auth.uid()));
CREATE POLICY "Equipe envia documentos de compras" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'compras-docs' AND public.is_team_member(auth.uid()));
CREATE POLICY "Equipe remove documentos de compras" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'compras-docs' AND public.is_team_member(auth.uid()));

-- 4. Autoverificação ---------------------------------------------------------------------
DO $$
DECLARE n int;
BEGIN
  SELECT count(*) INTO n FROM pg_class c JOIN pg_namespace s ON s.oid = c.relnamespace
  WHERE s.nspname = 'public' AND c.relkind IN ('r', 'v', 'm', 'p', 'f', 'S')
    AND (has_table_privilege('anon', c.oid, 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
         OR (c.relkind <> 'S' AND has_any_column_privilege('anon', c.oid, 'SELECT, INSERT, UPDATE, REFERENCES')));
  IF n > 0 THEN RAISE EXCEPTION 'anon acessa % objeto(s) do public', n; END IF;

  SELECT count(*) INTO n FROM pg_class c JOIN pg_namespace s ON s.oid = c.relnamespace
  WHERE s.nspname = 'public' AND c.relkind IN ('r', 'p') AND NOT c.relrowsecurity;
  IF n > 0 THEN RAISE EXCEPTION '% tabela(s) do public sem RLS', n; END IF;

  SELECT count(*) INTO n FROM pg_class c JOIN pg_namespace s ON s.oid = c.relnamespace
  WHERE s.nspname = 'public' AND c.relkind IN ('r', 'p')
    AND has_table_privilege('authenticated', c.oid, 'TRUNCATE');
  IF n > 0 THEN RAISE EXCEPTION 'authenticated pode TRUNCATE (ignora RLS) em % tabela(s)', n; END IF;

  SELECT count(*) INTO n FROM pg_policies
  WHERE schemaname IN ('public', 'storage') AND roles && ARRAY['anon', 'public']::name[];
  IF n > 0 THEN RAISE EXCEPTION 'Há % política(s) para anon/public', n; END IF;

  IF EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'compras-docs' AND public) THEN
    RAISE EXCEPTION 'Bucket compras-docs está público';
  END IF;
END $$;

COMMIT;
