CREATE TABLE public.analises (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  obra_id uuid NOT NULL REFERENCES public.obras(id) ON DELETE CASCADE,
  nome text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'rascunho',
  versao_atual integer NOT NULL DEFAULT 0,
  limite_confianca integer NOT NULL DEFAULT 70,
  enviada_obra_em timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.analise_versoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  analise_id uuid NOT NULL REFERENCES public.analises(id) ON DELETE CASCADE,
  numero integer NOT NULL,
  status text NOT NULL DEFAULT 'processando',
  resumo text NOT NULL DEFAULT '',
  confianca integer,
  motivo text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (analise_id, numero)
);
CREATE TABLE public.analise_documentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  analise_id uuid NOT NULL REFERENCES public.analises(id) ON DELETE CASCADE,
  nome text NOT NULL,
  caminho text NOT NULL,
  formato text NOT NULL DEFAULT 'pdf',
  disciplina text NOT NULL DEFAULT 'nao_classificado',
  tipo text NOT NULL DEFAULT '',
  paginas integer NOT NULL DEFAULT 0,
  texto text NOT NULL DEFAULT '',
  pdf_equivalente_id uuid REFERENCES public.analise_documentos(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.agente_tarefas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  versao_id uuid NOT NULL REFERENCES public.analise_versoes(id) ON DELETE CASCADE,
  agente text NOT NULL,
  status text NOT NULL DEFAULT 'pendente',
  depende_de text[] NOT NULL DEFAULT '{}',
  saida jsonb NOT NULL DEFAULT '{}'::jsonb,
  erro text,
  iniciado_em timestamptz,
  finalizado_em timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (versao_id, agente)
);
CREATE TABLE public.modelo_elementos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  versao_id uuid NOT NULL REFERENCES public.analise_versoes(id) ON DELETE CASCADE,
  agente text NOT NULL,
  categoria text NOT NULL DEFAULT 'elemento',
  tipo text NOT NULL DEFAULT '',
  nome text NOT NULL,
  disciplina text NOT NULL DEFAULT '',
  pavimento text NOT NULL DEFAULT '',
  ambiente text NOT NULL DEFAULT '',
  etapa text NOT NULL DEFAULT '',
  atributos jsonb NOT NULL DEFAULT '{}'::jsonb,
  quantidade numeric,
  unidade text NOT NULL DEFAULT '',
  confianca integer NOT NULL DEFAULT 50,
  status_revisao text NOT NULL DEFAULT 'pendente',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.modelo_relacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  versao_id uuid NOT NULL REFERENCES public.analise_versoes(id) ON DELETE CASCADE,
  origem_id uuid NOT NULL REFERENCES public.modelo_elementos(id) ON DELETE CASCADE,
  destino_id uuid NOT NULL REFERENCES public.modelo_elementos(id) ON DELETE CASCADE,
  tipo text NOT NULL
);
CREATE TABLE public.modelo_fontes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  elemento_id uuid NOT NULL REFERENCES public.modelo_elementos(id) ON DELETE CASCADE,
  documento_id uuid REFERENCES public.analise_documentos(id) ON DELETE SET NULL,
  pagina integer,
  trecho text NOT NULL DEFAULT ''
);
CREATE TABLE public.analise_pendencias (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  versao_id uuid NOT NULL REFERENCES public.analise_versoes(id) ON DELETE CASCADE,
  agente text NOT NULL,
  tipo text NOT NULL DEFAULT 'inconsistencia',
  severidade text NOT NULL DEFAULT 'media',
  titulo text NOT NULL,
  descricao text NOT NULL DEFAULT '',
  resposta text,
  resolvida boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.analise_revisoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  elemento_id uuid NOT NULL REFERENCES public.modelo_elementos(id) ON DELETE CASCADE,
  acao text NOT NULL,
  antes jsonb,
  depois jsonb,
  observacao text NOT NULL DEFAULT '',
  autor text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.obra_materiais_previstos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  obra_id uuid NOT NULL REFERENCES public.obras(id) ON DELETE CASCADE,
  origem_analise_id uuid REFERENCES public.analises(id) ON DELETE SET NULL,
  origem_elemento_id uuid,
  material text NOT NULL,
  unidade text NOT NULL DEFAULT '',
  quantidade numeric NOT NULL DEFAULT 0,
  etapa text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.etapas ADD COLUMN origem_analise_id uuid REFERENCES public.analises(id) ON DELETE SET NULL;
ALTER TABLE public.servicos ADD COLUMN origem_analise_id uuid REFERENCES public.analises(id) ON DELETE SET NULL;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['analises','analise_versoes','analise_documentos','agente_tarefas','modelo_elementos','modelo_relacoes','modelo_fontes','analise_pendencias','analise_revisoes','obra_materiais_previstos']
  LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated, anon', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY "Equipe vê %s" ON public.%I FOR SELECT TO authenticated USING (public.is_team_member(auth.uid()))', t, t);
    EXECUTE format('CREATE POLICY "Admin gerencia %s" ON public.%I FOR ALL TO authenticated USING (public.has_role(auth.uid(), ''admin'')) WITH CHECK (public.has_role(auth.uid(), ''admin''))', t, t);
    EXECUTE format('CREATE POLICY "tmp_anon_all_%s" ON public.%I FOR ALL TO anon USING (true) WITH CHECK (true)', t, t);
  END LOOP;
END $$;

CREATE POLICY "Equipe vê projetos" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'projetos' AND public.is_team_member(auth.uid()));
CREATE POLICY "Admin gerencia projetos" ON storage.objects FOR ALL TO authenticated USING (bucket_id = 'projetos' AND public.has_role(auth.uid(), 'admin')) WITH CHECK (bucket_id = 'projetos' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "tmp_anon_all_projetos" ON storage.objects FOR ALL TO anon USING (bucket_id = 'projetos') WITH CHECK (bucket_id = 'projetos');

ALTER PUBLICATION supabase_realtime ADD TABLE public.agente_tarefas;