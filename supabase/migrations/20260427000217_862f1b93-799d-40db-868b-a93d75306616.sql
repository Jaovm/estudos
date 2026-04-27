-- Notas fixas (mural permanente, independente da data)
CREATE TABLE public.notas_fixas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id TEXT NOT NULL,
  conteudo TEXT NOT NULL,
  cor TEXT NOT NULL DEFAULT 'amarelo',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.notas_fixas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "anon all notas_fixas" ON public.notas_fixas
  FOR ALL USING (true) WITH CHECK (true);

CREATE TRIGGER set_notas_fixas_updated_at
  BEFORE UPDATE ON public.notas_fixas
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Tarefas vinculadas a uma data específica
CREATE TABLE public.tarefas_agenda (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id TEXT NOT NULL,
  data_agenda DATE NOT NULL,
  conteudo TEXT NOT NULL,
  concluida BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.tarefas_agenda ENABLE ROW LEVEL SECURITY;

CREATE POLICY "anon all tarefas_agenda" ON public.tarefas_agenda
  FOR ALL USING (true) WITH CHECK (true);

CREATE INDEX idx_tarefas_agenda_user_data ON public.tarefas_agenda(usuario_id, data_agenda);

CREATE TRIGGER set_tarefas_agenda_updated_at
  BEFORE UPDATE ON public.tarefas_agenda
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();