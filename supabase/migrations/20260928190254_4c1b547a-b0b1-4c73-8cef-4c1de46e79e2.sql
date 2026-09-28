-- TEMPORARY: login disabled. Remove these policies when login is re-enabled.
GRANT SELECT, INSERT, UPDATE, DELETE ON public.obras, public.etapas, public.servicos TO anon;
CREATE POLICY "tmp_anon_all_obras" ON public.obras FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "tmp_anon_all_etapas" ON public.etapas FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "tmp_anon_all_servicos" ON public.servicos FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "tmp_anon_all_capas" ON storage.objects FOR ALL TO anon USING (bucket_id = 'obras-capas') WITH CHECK (bucket_id = 'obras-capas');