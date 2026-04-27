import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { obterUsuarioId } from "@/lib/usuario";
import {
  calibrarPesoInicial,
  gerarSequenciaIntercalada,
  type DisciplinaSeq,
  type NivelConhecimento,
  type TipoCognitivo,
} from "@/lib/algoritmos";
import { corParaIndice } from "@/lib/cores";

export interface Disciplina {
  id: string;
  usuario_id: string;
  nome: string;
  tipo_cognitivo: TipoCognitivo;
  nivel_conhecimento: NivelConhecimento;
  peso_atual: number;
  cor: string;
  ativo: boolean;
  ultimo_topico: string | null;
  inibir_ciclo: boolean;
}

export function useDisciplinas() {
  return useQuery({
    queryKey: ["disciplinas"],
    queryFn: async () => {
      const usuario_id = obterUsuarioId();
      const { data, error } = await supabase
        .from("disciplinas")
        .select("*")
        .eq("usuario_id", usuario_id)
        .eq("ativo", true)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as Disciplina[];
    },
  });
}

export function useCriarDisciplina() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      nome: string;
      tipo_cognitivo: TipoCognitivo;
      nivel_conhecimento: NivelConhecimento;
      indiceCor: number;
    }) => {
      const usuario_id = obterUsuarioId();
      const peso_atual = calibrarPesoInicial(input.nivel_conhecimento);
      const { error } = await supabase.from("disciplinas").insert({
        usuario_id,
        nome: input.nome,
        tipo_cognitivo: input.tipo_cognitivo,
        nivel_conhecimento: input.nivel_conhecimento,
        peso_atual,
        cor: corParaIndice(input.indiceCor),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["disciplinas"] });
      qc.invalidateQueries({ queryKey: ["ciclo"] });
    },
  });
}

export function useAtualizarNivel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; nivel: NivelConhecimento }) => {
      const peso = calibrarPesoInicial(input.nivel);
      const { error } = await supabase
        .from("disciplinas")
        .update({ nivel_conhecimento: input.nivel, peso_atual: peso })
        .eq("id", input.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["disciplinas"] });
      qc.invalidateQueries({ queryKey: ["ciclo"] });
    },
  });
}

/**
 * Edição completa: nome, tipo cognitivo e nível (recalibra peso a partir
 * do novo nível, mantendo paridade com o cadastro inicial).
 */
export function useEditarDisciplina() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      id: string;
      nome: string;
      tipo_cognitivo: TipoCognitivo;
      nivel_conhecimento: NivelConhecimento;
    }) => {
      const peso_atual = calibrarPesoInicial(input.nivel_conhecimento);
      const { error } = await supabase
        .from("disciplinas")
        .update({
          nome: input.nome,
          tipo_cognitivo: input.tipo_cognitivo,
          nivel_conhecimento: input.nivel_conhecimento,
          peso_atual,
        })
        .eq("id", input.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["disciplinas"] });
      qc.invalidateQueries({ queryKey: ["ciclo"] });
    },
  });
}

export function useRemoverDisciplina() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("disciplinas")
        .update({ ativo: false })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["disciplinas"] });
      qc.invalidateQueries({ queryKey: ["ciclo"] });
    },
  });
}

export function useAtualizarInibir() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; inibir: boolean }) => {
      const { error } = await supabase
        .from("disciplinas")
        .update({ inibir_ciclo: input.inibir })
        .eq("id", input.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["disciplinas"] });
      qc.invalidateQueries({ queryKey: ["ciclo"] });
    },
  });
}

export function useExcluirTodasDisciplinas() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const usuario_id = obterUsuarioId();
      const { error } = await supabase
        .from("disciplinas")
        .update({ ativo: false })
        .eq("usuario_id", usuario_id)
        .eq("ativo", true);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["disciplinas"] });
      qc.invalidateQueries({ queryKey: ["ciclo"] });
    },
  });
}

// ===== Ciclo contínuo =====
export interface Ciclo {
  id: string;
  rodada: number;
  sequencia: string[];
  posicao_atual: number;
}

export function useCicloAtual() {
  return useQuery({
    queryKey: ["ciclo"],
    queryFn: async (): Promise<Ciclo | null> => {
      const usuario_id = obterUsuarioId();
      const { data, error } = await supabase
        .from("ciclos_continuos")
        .select("*")
        .eq("usuario_id", usuario_id)
        .eq("ativo", true)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      return {
        id: data.id,
        rodada: data.rodada,
        sequencia: (data.sequencia as unknown as string[]) ?? [],
        posicao_atual: data.posicao_atual,
      };
    },
  });
}

export function useRegenerarCiclo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const usuario_id = obterUsuarioId();
      const { data: discs, error: e1 } = await supabase
        .from("disciplinas")
        .select("id, nome, tipo_cognitivo, peso_atual, inibir_ciclo")
        .eq("usuario_id", usuario_id)
        .eq("ativo", true);
      if (e1) throw e1;
      if (!discs || discs.length === 0) return;

      const elegiveis = discs.filter((d) => !(d as { inibir_ciclo?: boolean }).inibir_ciclo);
      if (elegiveis.length === 0) return;

      const seq = gerarSequenciaIntercalada(elegiveis as DisciplinaSeq[]);

      // desativa ciclos anteriores
      await supabase
        .from("ciclos_continuos")
        .update({ ativo: false })
        .eq("usuario_id", usuario_id)
        .eq("ativo", true);

      // próxima rodada
      const { data: ultimo } = await supabase
        .from("ciclos_continuos")
        .select("rodada")
        .eq("usuario_id", usuario_id)
        .order("rodada", { ascending: false })
        .limit(1)
        .maybeSingle();
      const rodada = (ultimo?.rodada ?? 0) + 1;

      const { error: e2 } = await supabase.from("ciclos_continuos").insert({
        usuario_id,
        rodada,
        sequencia: seq,
        posicao_atual: 0,
        ativo: true,
      });
      if (e2) throw e2;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ciclo"] }),
  });
}

export function useAvancarCiclo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (cicloId: string) => {
      const { data, error } = await supabase
        .from("ciclos_continuos")
        .select("posicao_atual, sequencia, rodada")
        .eq("id", cicloId)
        .single();
      if (error) throw error;
      const seq = (data.sequencia as unknown as string[]) ?? [];
      const novaPos = data.posicao_atual + 1;
      if (novaPos >= seq.length) {
        // fecha rodada e abre próxima — embaralha de novo
        // (deixamos a regeneração para o avançar simples; aqui só reinicia posição)
        await supabase
          .from("ciclos_continuos")
          .update({ posicao_atual: 0, rodada: data.rodada + 1 })
          .eq("id", cicloId);
      } else {
        await supabase
          .from("ciclos_continuos")
          .update({ posicao_atual: novaPos })
          .eq("id", cicloId);
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ciclo"] }),
  });
}

/**
 * Avança o ciclo "consumindo" o próximo bloco pendente da disciplina
 * informada. Usado pelo Registro Manual quando o usuário marca
 * "Contabilizar este tempo no ciclo atual?" — sem isso, o Progresso da
 * Rodada nunca refletiria o estudo manual. Se a disciplina não tiver mais
 * blocos pendentes na rodada atual, apenas avança 1 posição linear.
 */
export function useAvancarCicloPorDisciplina() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { disciplinaId: string }) => {
      const usuario_id = obterUsuarioId();
      const { data: ciclo, error } = await supabase
        .from("ciclos_continuos")
        .select("id, posicao_atual, sequencia, rodada")
        .eq("usuario_id", usuario_id)
        .eq("ativo", true)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      if (!ciclo) return;
      const seq = (ciclo.sequencia as unknown as string[]) ?? [];
      if (seq.length === 0) return;

      const pos = ciclo.posicao_atual;
      // Quantos blocos pendentes desta disciplina ainda existem na rodada atual?
      const pendentesDisc = seq.slice(pos).filter((id) => id === input.disciplinaId).length;

      let novaPos = pos;
      let novaRodada = ciclo.rodada;

      if (pendentesDisc > 0) {
        // "Consome" 1 bloco da disciplina: avança até passar do próximo
        // bloco pendente desta disciplina (mantém a sequência intacta).
        const offset = seq.slice(pos).findIndex((id) => id === input.disciplinaId);
        novaPos = pos + offset + 1;
      } else {
        // Sem blocos pendentes desta disciplina nesta rodada — avança 1.
        novaPos = pos + 1;
      }

      if (novaPos >= seq.length) {
        novaPos = 0;
        novaRodada = ciclo.rodada + 1;
      }

      const { error: e2 } = await supabase
        .from("ciclos_continuos")
        .update({ posicao_atual: novaPos, rodada: novaRodada })
        .eq("id", ciclo.id);
      if (e2) throw e2;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ciclo"] }),
  });
}

/**
 * Reinicia o ciclo atual (Req N): zera posicao_atual e remove TODAS as
 * sessões de estudo registradas durante a rodada atual (a partir do
 * created_at do ciclo). Isso zera o "Estudei X de Y" instantaneamente,
 * preservando a sequência intercalada gerada pela IA.
 */
export function useReiniciarCiclo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (cicloId: string) => {
      const usuario_id = obterUsuarioId();
      // pega o created_at do ciclo para apagar apenas as sessões da rodada atual
      const { data: ciclo, error: e0 } = await supabase
        .from("ciclos_continuos")
        .select("created_at")
        .eq("id", cicloId)
        .single();
      if (e0) throw e0;

      // apaga sessões da rodada atual
      const { error: e1 } = await supabase
        .from("sessoes_estudo")
        .delete()
        .eq("usuario_id", usuario_id)
        .gte("created_at", ciclo.created_at);
      if (e1) throw e1;

      // zera posição do ciclo
      const { error: e2 } = await supabase
        .from("ciclos_continuos")
        .update({ posicao_atual: 0 })
        .eq("id", cicloId);
      if (e2) throw e2;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ciclo"] });
      qc.invalidateQueries({ queryKey: ["sessoes"] });
      qc.invalidateQueries({ queryKey: ["insights"] });
    },
  });
}
