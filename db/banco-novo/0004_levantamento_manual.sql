-- =====================================================================
-- Levantamento manual de materiais — SOMENTE para o Supabase NOVO.
-- Aplique uma única vez, depois de banco-novo-completo.sql (independe da 0003).
--
-- obra_materiais_previstos passa a aceitar levantamento feito à mão, além do
-- que chega pela Análise IA:
--   servico_id       serviço a que o material se refere (opcional)
--   memoria_calculo  fórmula/memória da quantidade ("12 × 2,8 − 1,6")
--   perda            perda em % aplicada sobre a fórmula
--   editado_manual   linha criada ou ajustada por uma pessoa: a sincronização
--                    da análise nunca a apaga nem a sobrescreve
-- Linhas manuais têm origem_analise_id nulo. Escrita continua só para admin (RLS existente).
-- =====================================================================

BEGIN;

DO $$
BEGIN
  IF to_regprocedure('public.definir_admin_inicial(text)') IS NULL THEN
    RAISE EXCEPTION 'Aplique antes banco-novo-completo.sql (0001_seguranca_auth.sql).';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'obra_materiais_previstos' AND column_name = 'memoria_calculo') THEN
    RAISE EXCEPTION 'O levantamento manual já existe: este arquivo já foi aplicado.';
  END IF;
END $$;

ALTER TABLE public.obra_materiais_previstos
  ADD COLUMN servico_id uuid REFERENCES public.servicos(id) ON DELETE SET NULL,
  ADD COLUMN memoria_calculo text NOT NULL DEFAULT '',
  ADD COLUMN perda numeric NOT NULL DEFAULT 0 CHECK (perda >= 0 AND perda <= 100),
  ADD COLUMN editado_manual boolean NOT NULL DEFAULT false;

ALTER TABLE public.obra_materiais_previstos
  ADD CONSTRAINT obra_materiais_previstos_material_check CHECK (length(btrim(material)) > 0),
  ADD CONSTRAINT obra_materiais_previstos_quantidade_check CHECK (quantidade >= 0);

CREATE INDEX IF NOT EXISTS obra_materiais_previstos_obra_idx ON public.obra_materiais_previstos(obra_id, etapa_id);

-- Autoverificação: a tabela continua protegida.
DO $$
BEGIN
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.obra_materiais_previstos'::regclass) THEN
    RAISE EXCEPTION 'obra_materiais_previstos sem RLS';
  END IF;
  IF has_table_privilege('anon', 'public.obra_materiais_previstos', 'SELECT, INSERT, UPDATE, DELETE') THEN
    RAISE EXCEPTION 'anon acessa obra_materiais_previstos';
  END IF;
END $$;

COMMIT;
