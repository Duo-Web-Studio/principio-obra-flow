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