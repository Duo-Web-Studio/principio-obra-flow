ALTER TABLE public.analises ADD COLUMN vinculada_obra boolean NOT NULL DEFAULT false;
ALTER TABLE public.servicos ADD COLUMN origem_ref text, ADD COLUMN quantidade_num numeric, ADD COLUMN unidade text NOT NULL DEFAULT '', ADD COLUMN editado_manual boolean NOT NULL DEFAULT false, ADD COLUMN removido_revisao boolean NOT NULL DEFAULT false;
ALTER TABLE public.etapas ADD COLUMN origem_ref text;
ALTER TABLE public.obra_materiais_previstos ADD COLUMN etapa_id uuid REFERENCES public.etapas(id) ON DELETE SET NULL, ADD COLUMN comprar_ate date, ADD COLUMN origem_ref text;
CREATE TABLE public.obra_sincronizacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  obra_id uuid NOT NULL REFERENCES public.obras(id) ON DELETE CASCADE,
  analise_id uuid NOT NULL REFERENCES public.analises(id) ON DELETE CASCADE,
  versao_id uuid,
  assinatura text NOT NULL DEFAULT '',
  resumo jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.obra_sincronizacoes TO authenticated, anon;
GRANT ALL ON public.obra_sincronizacoes TO service_role;
ALTER TABLE public.obra_sincronizacoes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Equipe vê obra_sincronizacoes" ON public.obra_sincronizacoes FOR SELECT TO authenticated USING (public.is_team_member(auth.uid()));
CREATE POLICY "Admin gerencia obra_sincronizacoes" ON public.obra_sincronizacoes FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY tmp_anon_all_obra_sincronizacoes ON public.obra_sincronizacoes FOR ALL TO anon USING (true) WITH CHECK (true);