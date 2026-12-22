-- =====================================================================
-- Consumo de materiais por serviço — SOMENTE para o Supabase NOVO.
-- Aplique uma única vez, depois de banco-novo-completo.sql.
--
-- estoque_movimentos passa a registrar o que foi usado e descartado em cada serviço:
--   servico_id  serviço em que o material foi utilizado/descartado (opcional)
--   tipo        'entrada' | 'saida' (utilizado) | 'descarte' (perda, quebra, sobra inutilizada)
-- O saldo continua derivado (entradas − saídas − descartes, src/lib/estoque.ts); o descarte
-- sai do estoque mas não conta como necessidade atendida.
-- =====================================================================

BEGIN;

DO $$
DECLARE c text;
BEGIN
  IF to_regprocedure('public.definir_admin_inicial(text)') IS NULL THEN
    RAISE EXCEPTION 'Aplique antes banco-novo-completo.sql (0001_seguranca_auth.sql).';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'estoque_movimentos' AND column_name = 'servico_id') THEN
    RAISE EXCEPTION 'O consumo por serviço já existe: este arquivo já foi aplicado.';
  END IF;
  -- troca a regra de tipo (criada sem nome explícito na migração 0002)
  FOR c IN SELECT conname FROM pg_constraint
           WHERE conrelid = 'public.estoque_movimentos'::regclass AND contype = 'c' AND pg_get_constraintdef(oid) LIKE '%tipo%'
  LOOP
    EXECUTE format('ALTER TABLE public.estoque_movimentos DROP CONSTRAINT %I', c);
  END LOOP;
END $$;

ALTER TABLE public.estoque_movimentos
  ADD COLUMN servico_id uuid REFERENCES public.servicos(id) ON DELETE SET NULL,
  ADD CONSTRAINT estoque_movimentos_tipo_check CHECK (tipo IN ('entrada', 'saida', 'descarte'));

CREATE INDEX estoque_movimentos_servico_idx ON public.estoque_movimentos(servico_id);

DO $$
BEGIN
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.estoque_movimentos'::regclass) THEN
    RAISE EXCEPTION 'estoque_movimentos sem RLS';
  END IF;
  IF has_table_privilege('anon', 'public.estoque_movimentos', 'SELECT, INSERT, UPDATE, DELETE') THEN
    RAISE EXCEPTION 'anon acessa estoque_movimentos';
  END IF;
END $$;

COMMIT;
