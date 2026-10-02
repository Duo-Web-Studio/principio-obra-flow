ALTER TABLE public.modelo_elementos
  ADD COLUMN IF NOT EXISTS pavimento_ref text,
  ADD COLUMN IF NOT EXISTS ambiente_ref text,
  ADD COLUMN IF NOT EXISTS memoria_calculo jsonb;

CREATE TABLE public.analise_comparacoes (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  analise_id uuid NOT NULL REFERENCES public.analises(id) ON DELETE CASCADE,
  versao_base_id uuid NOT NULL REFERENCES public.analise_versoes(id) ON DELETE CASCADE,
  versao_nova_id uuid NOT NULL REFERENCES public.analise_versoes(id) ON DELETE CASCADE,
  diff jsonb NOT NULL DEFAULT '{}'::jsonb,
  impactos jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (versao_nova_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.analise_comparacoes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.analise_comparacoes TO anon;
GRANT ALL ON public.analise_comparacoes TO service_role;
ALTER TABLE public.analise_comparacoes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Equipe vê comparações" ON public.analise_comparacoes FOR SELECT TO authenticated USING (public.is_team_member(auth.uid()));
CREATE POLICY "Admin gerencia comparações" ON public.analise_comparacoes FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "tmp_anon_all_comparacoes" ON public.analise_comparacoes FOR ALL TO anon USING (true) WITH CHECK (true);