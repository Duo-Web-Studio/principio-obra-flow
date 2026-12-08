-- =====================================================================================
-- BANCO NOVO DA PRINCÍPIO — ARQUIVO ÚNICO (GERADO, não editar à mão)
-- Gerado por db/banco-novo/montar-arquivo-unico.mjs a partir de:
--   supabase/migrations/20260928185141_b9928b4b-ffe7-4451-a090-1ab1ce59e863.sql
--   supabase/migrations/20260928185154_fbef42dd-9016-41ab-8774-b113b991ff74.sql
--   supabase/migrations/20260928190254_4c1b547a-b0b1-4c73-8cef-4c1de46e79e2.sql
--   supabase/migrations/20260928191617_1e16cdb9-1ad2-411b-9afa-0ea39c18812d.sql
--   supabase/migrations/20261002174618_e430bbd6-db49-41ee-825a-1382eb5a9edd.sql
--   supabase/migrations/20261002180607_9c314a3d-310c-4d44-b5dc-a05394fc2491.sql
--   drizzle/migrations/0000_sincronizacao_obra.sql
--   drizzle/migrations/0001_documentos_flexiveis.sql
--   drizzle/migrations/0002_estoque_movimentos.sql
--   drizzle/migrations/0003_elementos_edicao_manual.sql
--   drizzle/migrations/0004_tarefa_lease.sql
--   drizzle/migrations/0005_tarefa_tentativas.sql
--   db/banco-novo/0001_seguranca_auth.sql
--
-- SOMENTE para um projeto Supabase NOVO e VAZIO. Nunca no banco da Lovable.
-- Tudo roda numa única transação: se qualquer passo falhar, nada é aplicado.
-- A trava abaixo recusa qualquer banco que já tenha tabelas no schema public.
-- Não inclui o agendador da IA (db/banco-novo/0002_agendador_ia.sql, fase final).
-- =====================================================================================

BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace s ON s.oid = c.relnamespace
             WHERE s.nspname = 'public' AND c.relkind IN ('r', 'p', 'v', 'm'))
     OR EXISTS (SELECT 1 FROM pg_type t JOIN pg_namespace s ON s.oid = t.typnamespace
                WHERE s.nspname = 'public' AND t.typname = 'app_role') THEN
    RAISE EXCEPTION 'Este banco não está vazio (já há tabelas em public). Este arquivo é só para o Supabase novo e vazio.';
  END IF;
END $$;

-- >>> supabase/migrations/20260928185141_b9928b4b-ffe7-4451-a090-1ab1ce59e863.sql
CREATE TYPE public.app_role AS ENUM ('admin', 'compras');

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY,
  nome text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE OR REPLACE FUNCTION public.is_team_member(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles r JOIN public.profiles p ON p.id = r.user_id
                 WHERE r.user_id = _user_id AND p.ativo)
$$;

CREATE OR REPLACE FUNCTION public.admin_exists()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin')
$$;
GRANT EXECUTE ON FUNCTION public.admin_exists() TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.claim_first_admin()
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN false; END IF;
  PERFORM pg_advisory_xact_lock(424242);
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin') THEN RETURN false; END IF;
  INSERT INTO public.profiles (id, nome, email)
    VALUES (auth.uid(), coalesce(auth.jwt()->'user_metadata'->>'nome', ''), coalesce(auth.jwt()->>'email', ''))
    ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.user_roles (user_id, role) VALUES (auth.uid(), 'admin');
  RETURN true;
END $$;
REVOKE EXECUTE ON FUNCTION public.claim_first_admin() FROM anon;

CREATE POLICY "Membros veem perfis" ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_team_member(auth.uid()));
CREATE POLICY "Usuário edita o próprio perfil" ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid()) WITH CHECK (id = auth.uid());
CREATE POLICY "Admin edita perfis" ON public.profiles FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Ver próprios papéis ou admin vê todos" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.obras (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  local text NOT NULL DEFAULT '',
  tipo text NOT NULL DEFAULT '',
  area text NOT NULL DEFAULT '',
  inicio date,
  previsao date,
  responsavel text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'Planejada',
  custo_previsto numeric NOT NULL DEFAULT 0,
  imagem_url text,
  arquivada boolean NOT NULL DEFAULT false,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.obras TO authenticated;
GRANT ALL ON public.obras TO service_role;
ALTER TABLE public.obras ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.etapas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  obra_id uuid NOT NULL REFERENCES public.obras(id) ON DELETE CASCADE,
  nome text NOT NULL,
  responsavel text NOT NULL DEFAULT '',
  ordem integer NOT NULL DEFAULT 0,
  inicio date,
  fim date,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX etapas_obra_idx ON public.etapas(obra_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.etapas TO authenticated;
GRANT ALL ON public.etapas TO service_role;
ALTER TABLE public.etapas ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.servicos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  etapa_id uuid NOT NULL REFERENCES public.etapas(id) ON DELETE CASCADE,
  nome text NOT NULL,
  inicio date,
  fim date,
  progresso integer NOT NULL DEFAULT 0,
  responsavel text NOT NULL DEFAULT '',
  quantidade text NOT NULL DEFAULT '',
  ordem integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX servicos_etapa_idx ON public.servicos(etapa_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.servicos TO authenticated;
GRANT ALL ON public.servicos TO service_role;
ALTER TABLE public.servicos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Equipe vê obras" ON public.obras FOR SELECT TO authenticated USING (public.is_team_member(auth.uid()));
CREATE POLICY "Admin gerencia obras" ON public.obras FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Equipe vê etapas" ON public.etapas FOR SELECT TO authenticated USING (public.is_team_member(auth.uid()));
CREATE POLICY "Admin gerencia etapas" ON public.etapas FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Equipe vê serviços" ON public.servicos FOR SELECT TO authenticated USING (public.is_team_member(auth.uid()));
CREATE POLICY "Admin gerencia serviços" ON public.servicos FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Equipe vê capas" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'obras-capas' AND public.is_team_member(auth.uid()));
CREATE POLICY "Admin envia capas" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'obras-capas' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin altera capas" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'obras-capas' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin remove capas" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'obras-capas' AND public.has_role(auth.uid(), 'admin'));
;

-- >>> supabase/migrations/20260928185154_fbef42dd-9016-41ab-8774-b113b991ff74.sql
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_team_member(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.claim_first_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_team_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_first_admin() TO authenticated;
;

-- >>> supabase/migrations/20260928190254_4c1b547a-b0b1-4c73-8cef-4c1de46e79e2.sql
-- TEMPORARY: login disabled. Remove these policies when login is re-enabled.
GRANT SELECT, INSERT, UPDATE, DELETE ON public.obras, public.etapas, public.servicos TO anon;
CREATE POLICY "tmp_anon_all_obras" ON public.obras FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "tmp_anon_all_etapas" ON public.etapas FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "tmp_anon_all_servicos" ON public.servicos FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "tmp_anon_all_capas" ON storage.objects FOR ALL TO anon USING (bucket_id = 'obras-capas') WITH CHECK (bucket_id = 'obras-capas');
;

-- >>> supabase/migrations/20260928191617_1e16cdb9-1ad2-411b-9afa-0ea39c18812d.sql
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
;

-- >>> supabase/migrations/20261002174618_e430bbd6-db49-41ee-825a-1382eb5a9edd.sql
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
;

-- >>> supabase/migrations/20261002180607_9c314a3d-310c-4d44-b5dc-a05394fc2491.sql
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
;

-- >>> drizzle/migrations/0000_sincronizacao_obra.sql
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
;

-- >>> drizzle/migrations/0001_documentos_flexiveis.sql
ALTER TABLE public.analise_documentos
  ADD COLUMN IF NOT EXISTS nome_exibicao text,
  ADD COLUMN IF NOT EXISTS descricao text,
  ADD COLUMN IF NOT EXISTS perfil jsonb,
  ADD COLUMN IF NOT EXISTS substituido_por uuid REFERENCES public.analise_documentos(id) ON DELETE SET NULL;
COMMENT ON COLUMN public.analise_documentos.tipo_documento_id IS 'DEPRECATED: upload no longer uses fixed document types; content profile lives in perfil';
;

-- >>> drizzle/migrations/0002_estoque_movimentos.sql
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
;

-- >>> drizzle/migrations/0003_elementos_edicao_manual.sql
ALTER TABLE public.modelo_elementos ADD COLUMN editado_manual boolean NOT NULL DEFAULT false;
ALTER TABLE public.modelo_elementos ADD COLUMN removido_revisao boolean NOT NULL DEFAULT false;
ALTER TABLE public.modelo_elementos ADD COLUMN observacao text NOT NULL DEFAULT '';
;

-- >>> drizzle/migrations/0004_tarefa_lease.sql
ALTER TABLE public.agente_tarefas ADD COLUMN IF NOT EXISTS lease_ate timestamptz;
;

-- >>> drizzle/migrations/0005_tarefa_tentativas.sql
ALTER TABLE public.agente_tarefas ADD COLUMN IF NOT EXISTS tentativas integer NOT NULL DEFAULT 0;
;

-- >>> db/banco-novo/0001_seguranca_auth.sql (sem o BEGIN/COMMIT próprio)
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
