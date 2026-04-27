
-- Disciplinas
CREATE TABLE public.disciplinas (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  usuario_id TEXT NOT NULL,
  nome TEXT NOT NULL,
  tipo_cognitivo TEXT NOT NULL CHECK (tipo_cognitivo IN ('exatas','humanas','hibrida')),
  nivel_conhecimento TEXT NOT NULL CHECK (nivel_conhecimento IN ('nenhum','baixo','medio','bom','alto')),
  peso_atual NUMERIC NOT NULL DEFAULT 1.0,
  cor TEXT NOT NULL DEFAULT '#6366f1',
  ativo BOOLEAN NOT NULL DEFAULT true,
  ultimo_topico TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_disciplinas_usuario ON public.disciplinas(usuario_id);

-- Sessões de estudo
CREATE TABLE public.sessoes_estudo (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  usuario_id TEXT NOT NULL,
  disciplina_id UUID NOT NULL REFERENCES public.disciplinas(id) ON DELETE CASCADE,
  topico TEXT NOT NULL,
  metodo TEXT NOT NULL,
  tempo_liquido_min INTEGER NOT NULL,
  total_questoes INTEGER NOT NULL DEFAULT 0,
  total_acertos INTEGER NOT NULL DEFAULT 0,
  taxa_acerto NUMERIC,
  dificuldade TEXT NOT NULL CHECK (dificuldade IN ('facil','medio','dificil')),
  percepcao_conhecimento INTEGER NOT NULL CHECK (percepcao_conhecimento BETWEEN 1 AND 5),
  flow_extra_seg INTEGER NOT NULL DEFAULT 0,
  zdp_detectada BOOLEAN NOT NULL DEFAULT false,
  srs_ativo BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_sessoes_usuario ON public.sessoes_estudo(usuario_id);
CREATE INDEX idx_sessoes_disciplina ON public.sessoes_estudo(disciplina_id);

-- Revisões agendadas (SRS)
CREATE TABLE public.revisoes_agendadas (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  usuario_id TEXT NOT NULL,
  sessao_id UUID NOT NULL REFERENCES public.sessoes_estudo(id) ON DELETE CASCADE,
  disciplina_id UUID NOT NULL REFERENCES public.disciplinas(id) ON DELETE CASCADE,
  topico TEXT NOT NULL,
  data_agendada DATE NOT NULL,
  ease NUMERIC NOT NULL DEFAULT 2.5,
  intervalo_dias INTEGER NOT NULL DEFAULT 1,
  ordem INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente','feita','pulada')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_revisoes_usuario ON public.revisoes_agendadas(usuario_id);
CREATE INDEX idx_revisoes_data ON public.revisoes_agendadas(data_agendada);

-- Insights de IA
CREATE TABLE public.insights_ia (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  usuario_id TEXT NOT NULL,
  tipo TEXT NOT NULL,
  prioridade TEXT NOT NULL DEFAULT 'info' CHECK (prioridade IN ('info','acao','critico')),
  titulo TEXT NOT NULL,
  mensagem TEXT NOT NULL,
  payload JSONB,
  lido BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_insights_usuario ON public.insights_ia(usuario_id);

-- Ciclos contínuos
CREATE TABLE public.ciclos_continuos (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  usuario_id TEXT NOT NULL,
  rodada INTEGER NOT NULL DEFAULT 1,
  sequencia JSONB NOT NULL,
  posicao_atual INTEGER NOT NULL DEFAULT 0,
  ativo BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_ciclos_usuario ON public.ciclos_continuos(usuario_id);

-- RLS
ALTER TABLE public.disciplinas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sessoes_estudo ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.revisoes_agendadas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.insights_ia ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ciclos_continuos ENABLE ROW LEVEL SECURITY;

-- Políticas permissivas (sem auth) — filtro por usuario_id é feito no app
CREATE POLICY "anon all disciplinas" ON public.disciplinas FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "anon all sessoes" ON public.sessoes_estudo FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "anon all revisoes" ON public.revisoes_agendadas FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "anon all insights" ON public.insights_ia FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "anon all ciclos" ON public.ciclos_continuos FOR ALL USING (true) WITH CHECK (true);

-- Trigger updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_disciplinas_updated BEFORE UPDATE ON public.disciplinas
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_ciclos_updated BEFORE UPDATE ON public.ciclos_continuos
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
