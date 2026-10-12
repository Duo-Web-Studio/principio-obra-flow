ALTER TABLE public.modelo_elementos ADD COLUMN editado_manual boolean NOT NULL DEFAULT false;
ALTER TABLE public.modelo_elementos ADD COLUMN removido_revisao boolean NOT NULL DEFAULT false;
ALTER TABLE public.modelo_elementos ADD COLUMN observacao text NOT NULL DEFAULT '';