CREATE TABLE public.estoque_movimentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  obra_id uuid NOT NULL REFERENCES public.obras(id) ON DELETE CASCADE,
  material text NOT NULL,
  unidade text NOT NULL DEFAULT '',
  tipo text NOT NULL CHECK (tipo IN ('entrada','saida')),
  quantidade numeric NOT NULL CHECK (quantidade > 0),
  data date NOT NULL DEFAULT current_date,
  observacao text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX estoque_movimentos_obra_idx ON public.estoque_movimentos(obra_id, material);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.estoque_movimentos TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.estoque_movimentos TO anon;
GRANT ALL ON public.estoque_movimentos TO service_role;
ALTER TABLE public.estoque_movimentos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Equipe vê estoque_movimentos" ON public.estoque_movimentos FOR SELECT TO authenticated USING (public.is_team_member(auth.uid()));
CREATE POLICY "Equipe registra estoque_movimentos" ON public.estoque_movimentos FOR INSERT TO authenticated WITH CHECK (public.is_team_member(auth.uid()));
CREATE POLICY "Admin gerencia estoque_movimentos" ON public.estoque_movimentos FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY tmp_anon_all_estoque_movimentos ON public.estoque_movimentos FOR ALL TO anon USING (true) WITH CHECK (true);