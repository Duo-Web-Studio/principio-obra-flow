ALTER TABLE public.analise_documentos
  ADD COLUMN IF NOT EXISTS nome_exibicao text,
  ADD COLUMN IF NOT EXISTS descricao text,
  ADD COLUMN IF NOT EXISTS perfil jsonb,
  ADD COLUMN IF NOT EXISTS substituido_por uuid REFERENCES public.analise_documentos(id) ON DELETE SET NULL;
COMMENT ON COLUMN public.analise_documentos.tipo_documento_id IS 'DEPRECATED: upload no longer uses fixed document types; content profile lives in perfil';