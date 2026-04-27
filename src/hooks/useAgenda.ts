import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { obterUsuarioId } from "@/lib/usuario";

/**
 * Hook do Widget de Agenda do Dashboard:
 *  - Notas Fixas (mural permanente)
 *  - Tarefas Agenda (vinculadas a uma data)
 *
 * Mantém o padrão dos demais hooks: query keys curtas, invalidação ampla
 * no onSuccess para refletir as mudanças instantaneamente na UI.
 */

export type CorNota = "amarelo" | "rosa" | "azul" | "verde";

export interface NotaFixa {
  id: string;
  conteudo: string;
  cor: CorNota;
  created_at: string;
}

export interface TarefaAgenda {
  id: string;
  data_agenda: string; // YYYY-MM-DD
  conteudo: string;
  concluida: boolean;
  created_at: string;
}

// ───── NOTAS FIXAS ─────

export function useNotasFixas() {
  return useQuery({
    queryKey: ["notas-fixas"],
    queryFn: async (): Promise<NotaFixa[]> => {
      const usuario_id = obterUsuarioId();
      const { data, error } = await supabase
        .from("notas_fixas")
        .select("*")
        .eq("usuario_id", usuario_id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as NotaFixa[];
    },
  });
}

export function useCriarNotaFixa() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { conteudo: string; cor?: CorNota }) => {
      const usuario_id = obterUsuarioId();
      const { error } = await supabase.from("notas_fixas").insert({
        usuario_id,
        conteudo: input.conteudo,
        cor: input.cor ?? "amarelo",
      });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notas-fixas"] }),
  });
}

export function useExcluirNotaFixa() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("notas_fixas").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notas-fixas"] }),
  });
}

// ───── TAREFAS POR DATA ─────

export function useTarefasAgenda() {
  return useQuery({
    queryKey: ["tarefas-agenda"],
    queryFn: async (): Promise<TarefaAgenda[]> => {
      const usuario_id = obterUsuarioId();
      const { data, error } = await supabase
        .from("tarefas_agenda")
        .select("*")
        .eq("usuario_id", usuario_id)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as TarefaAgenda[];
    },
  });
}

export function useCriarTarefa() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { data_agenda: string; conteudo: string }) => {
      const usuario_id = obterUsuarioId();
      const { error } = await supabase.from("tarefas_agenda").insert({
        usuario_id,
        data_agenda: input.data_agenda,
        conteudo: input.conteudo,
      });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["tarefas-agenda"] }),
  });
}

export function useExcluirTarefa() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("tarefas_agenda").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["tarefas-agenda"] }),
  });
}

export function useToggleTarefa() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; concluida: boolean }) => {
      const { error } = await supabase
        .from("tarefas_agenda")
        .update({ concluida: input.concluida })
        .eq("id", input.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["tarefas-agenda"] }),
  });
}
