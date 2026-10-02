CREATE TABLE public.disciplinas_config (
  id text PRIMARY KEY, nome text NOT NULL, ordem int NOT NULL DEFAULT 0,
  coordenador text NOT NULL, ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.disciplinas_config TO authenticated, anon;
GRANT ALL ON public.disciplinas_config TO service_role;
ALTER TABLE public.disciplinas_config ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Equipe vê disciplinas_config" ON public.disciplinas_config FOR SELECT TO authenticated USING (is_team_member(auth.uid()));
CREATE POLICY "Admin gerencia disciplinas_config" ON public.disciplinas_config FOR ALL TO authenticated USING (has_role(auth.uid(),'admin')) WITH CHECK (has_role(auth.uid(),'admin'));
CREATE POLICY tmp_anon_all_disciplinas_config ON public.disciplinas_config FOR ALL TO anon USING (true) WITH CHECK (true);

CREATE TABLE public.tipos_documento_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  disciplina_id text NOT NULL REFERENCES public.disciplinas_config(id) ON DELETE CASCADE,
  nome text NOT NULL, ordem int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tipos_documento_config TO authenticated, anon;
GRANT ALL ON public.tipos_documento_config TO service_role;
ALTER TABLE public.tipos_documento_config ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Equipe vê tipos_documento_config" ON public.tipos_documento_config FOR SELECT TO authenticated USING (is_team_member(auth.uid()));
CREATE POLICY "Admin gerencia tipos_documento_config" ON public.tipos_documento_config FOR ALL TO authenticated USING (has_role(auth.uid(),'admin')) WITH CHECK (has_role(auth.uid(),'admin'));
CREATE POLICY tmp_anon_all_tipos_documento_config ON public.tipos_documento_config FOR ALL TO anon USING (true) WITH CHECK (true);

INSERT INTO public.disciplinas_config (id, nome, ordem, coordenador) VALUES
 ('arquitetonico','Arquitetônico',1,'arquitetonico'),
 ('estrutural','Estrutural',2,'estrutural'),
 ('hidraulico','Hidráulico / Sanitário',3,'hidraulico'),
 ('eletrico','Elétrico',4,'eletrico'),
 ('dados','Dados / CFTV',5,'dados'),
 ('complementar','Complementares',6,'complementares'),
 ('memorial','Memoriais e especificações',7,'memoriais');

INSERT INTO public.tipos_documento_config (disciplina_id, nome, ordem)
SELECT d, n, o FROM (VALUES
 ('arquitetonico','Planta baixa',1),('arquitetonico','Cortes',2),('arquitetonico','Fachadas',3),('arquitetonico','Detalhes',4),('arquitetonico','Cobertura',5),('arquitetonico','Outros documentos arquitetônicos',6),
 ('estrutural','Fundação',1),('estrutural','Formas',2),('estrutural','Armaduras',3),('estrutural','Pilares',4),('estrutural','Vigas',5),('estrutural','Lajes',6),('estrutural','Detalhes',7),('estrutural','Outros',8),
 ('hidraulico','Água fria',1),('hidraulico','Água quente',2),('hidraulico','Esgoto',3),('hidraulico','Ventilação',4),('hidraulico','Águas pluviais',5),('hidraulico','Detalhes',6),('hidraulico','Isométricos',7),('hidraulico','Outros',8),
 ('eletrico','Iluminação',1),('eletrico','Tomadas',2),('eletrico','Circuitos',3),('eletrico','Quadros',4),('eletrico','Diagramas',5),('eletrico','Infraestrutura',6),('eletrico','Detalhes',7),('eletrico','Outros',8),
 ('dados','Rede lógica',1),('dados','Cabeamento',2),('dados','Rack',3),('dados','CFTV',4),('dados','Câmeras',5),('dados','Infraestrutura',6),('dados','Diagramas',7),('dados','Equipamentos',8),('dados','Outros',9),
 ('complementar','Incêndio',1),('complementar','SPDA',2),('complementar','Gás',3),('complementar','Climatização',4),('complementar','Outros',5),
 ('memorial','Memorial descritivo',1),('memorial','Especificação técnica',2)
) AS v(d,n,o);

CREATE TABLE public.analise_paginas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  analise_id uuid NOT NULL REFERENCES public.analises(id) ON DELETE CASCADE,
  documento_id uuid NOT NULL REFERENCES public.analise_documentos(id) ON DELETE CASCADE,
  numero int NOT NULL,
  texto text NOT NULL DEFAULT '',
  imagem_path text,
  status text NOT NULL DEFAULT 'pendente',
  tentativas int NOT NULL DEFAULT 0,
  revisoes int NOT NULL DEFAULT 0,
  erro text,
  extracao jsonb NOT NULL DEFAULT '{}'::jsonb,
  tokens int NOT NULL DEFAULT 0,
  iniciado_em timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (documento_id, numero));
CREATE INDEX analise_paginas_analise_idx ON public.analise_paginas(analise_id, status);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.analise_paginas TO authenticated, anon;
GRANT ALL ON public.analise_paginas TO service_role;
ALTER TABLE public.analise_paginas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Equipe vê analise_paginas" ON public.analise_paginas FOR SELECT TO authenticated USING (is_team_member(auth.uid()));
CREATE POLICY "Admin gerencia analise_paginas" ON public.analise_paginas FOR ALL TO authenticated USING (has_role(auth.uid(),'admin')) WITH CHECK (has_role(auth.uid(),'admin'));
CREATE POLICY tmp_anon_all_analise_paginas ON public.analise_paginas FOR ALL TO anon USING (true) WITH CHECK (true);

ALTER TABLE public.analise_documentos
  ADD COLUMN tipo_documento_id uuid REFERENCES public.tipos_documento_config(id) ON DELETE SET NULL,
  ADD COLUMN consolidado jsonb,
  ADD COLUMN tokens int NOT NULL DEFAULT 0;
ALTER TABLE public.modelo_elementos
  ADD COLUMN subdisciplina text NOT NULL DEFAULT '',
  ADD COLUMN subtipo text NOT NULL DEFAULT '',
  ADD COLUMN setor text NOT NULL DEFAULT '',
  ADD COLUMN origem_info text NOT NULL DEFAULT 'extraido',
  ADD COLUMN ref text NOT NULL DEFAULT '';
ALTER TABLE public.modelo_fontes ADD COLUMN pagina_id uuid REFERENCES public.analise_paginas(id) ON DELETE SET NULL;
ALTER TABLE public.agente_tarefas ADD COLUMN tokens int NOT NULL DEFAULT 0;