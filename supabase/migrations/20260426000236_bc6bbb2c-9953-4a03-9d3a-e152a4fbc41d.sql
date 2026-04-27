ALTER TABLE public.sessoes_estudo
ADD COLUMN IF NOT EXISTS inicio_em TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_sessoes_inicio_em ON public.sessoes_estudo(inicio_em);