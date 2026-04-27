import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { obterUsuarioId } from "@/lib/usuario";
import {
  calcularAjusteRota,
  detectarZDP,
  gerarProximasRevisoes,
  type Dificuldade,
} from "@/lib/algoritmos";

export interface SessaoInput {
  disciplina_id: string;
  topico: string;
  metodo: string;
  tempo_liquido_min: number;
  total_questoes: number;
  total_acertos: number;
  dificuldade: Dificuldade;
  percepcao_conhecimento: number;
  flow_extra_seg: number;
  srs_ativo: boolean;
  /** Data/hora local em que o estudo aconteceu (Req O — registro retroativo). */
  inicio_em?: string | null;
  /** Se true, força o created_at a respeitar inicio_em (afeta o ciclo atual). */
  afetar_ciclo_atual?: boolean;
}

export function useSessoes() {
  return useQuery({
    queryKey: ["sessoes"],
    queryFn: async () => {
      const usuario_id = obterUsuarioId();
      const { data, error } = await supabase
        .from("sessoes_estudo")
        .select("*")
        .eq("usuario_id", usuario_id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useRevisoesPendentes() {
  return useQuery({
    queryKey: ["revisoes-pendentes"],
    queryFn: async () => {
      const usuario_id = obterUsuarioId();
      const hoje = new Date().toISOString().slice(0, 10);
      const { data, error } = await supabase
        .from("revisoes_agendadas")
        .select("*")
        .eq("usuario_id", usuario_id)
        .eq("status", "pendente")
        .lte("data_agendada", hoje);
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useRevisoesTodas() {
  return useQuery({
    queryKey: ["revisoes-todas"],
    queryFn: async () => {
      const usuario_id = obterUsuarioId();
      const { data, error } = await supabase
        .from("revisoes_agendadas")
        .select("*")
        .eq("usuario_id", usuario_id)
        .order("data_agendada", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useAtualizarRevisao() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; status: "feita" | "adiada" | "pendente"; novaData?: string }) => {
      const patch: { status: string; data_agendada?: string } = { status: input.status };
      if (input.novaData) patch.data_agendada = input.novaData;
      const { error } = await supabase
        .from("revisoes_agendadas")
        .update(patch)
        .eq("id", input.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["revisoes-pendentes"] });
      qc.invalidateQueries({ queryKey: ["revisoes-todas"] });
    },
  });
}

export function useInsights() {
  return useQuery({
    queryKey: ["insights"],
    queryFn: async () => {
      const usuario_id = obterUsuarioId();
      const { data, error } = await supabase
        .from("insights_ia")
        .select("*")
        .eq("usuario_id", usuario_id)
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useConfirmarSessao() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: SessaoInput) => {
      const usuario_id = obterUsuarioId();
      const taxa =
        input.total_questoes > 0 ? input.total_acertos / input.total_questoes : null;
      const zdp = taxa != null && detectarZDP(input.dificuldade, taxa);

      // 1) Insere sessão. Se inicio_em foi informado E o usuário marcou
      //    "afetar ciclo atual", também sobrescrevemos created_at (que é o
      //    campo usado para todas as agregações de tempo/streak/ciclo).
      const insertPayload: Record<string, unknown> = {
        usuario_id,
        disciplina_id: input.disciplina_id,
        topico: input.topico,
        metodo: input.metodo,
        tempo_liquido_min: input.tempo_liquido_min,
        total_questoes: input.total_questoes,
        total_acertos: input.total_acertos,
        taxa_acerto: taxa,
        dificuldade: input.dificuldade,
        percepcao_conhecimento: input.percepcao_conhecimento,
        flow_extra_seg: input.flow_extra_seg,
        zdp_detectada: !!zdp,
        srs_ativo: input.srs_ativo,
      };
      if (input.inicio_em) {
        insertPayload.inicio_em = input.inicio_em;
        if (input.afetar_ciclo_atual) {
          insertPayload.created_at = input.inicio_em;
        }
      }
      const { data: sess, error: e1 } = await supabase
        .from("sessoes_estudo")
        .insert(insertPayload as never)
        .select("id")
        .single();
      if (e1) throw e1;

      // 2) Atualiza último tópico da disciplina
      await supabase
        .from("disciplinas")
        .update({ ultimo_topico: input.topico })
        .eq("id", input.disciplina_id);

      // 3) Agenda 3 revisões SRS se ativo
      if (input.srs_ativo) {
        const revisoes = gerarProximasRevisoes(input.dificuldade);
        const rows = revisoes.map((r) => ({
          usuario_id,
          sessao_id: sess.id,
          disciplina_id: input.disciplina_id,
          topico: input.topico,
          data_agendada: r.data.toISOString().slice(0, 10),
          ease: r.ease,
          intervalo_dias: r.intervalo,
          ordem: r.ordem,
        }));
        await supabase.from("revisoes_agendadas").insert(rows);
      }

      // 4) Calcula ajuste de rota com últimas 5 sessões da disciplina
      const { data: ult } = await supabase
        .from("sessoes_estudo")
        .select("taxa_acerto, percepcao_conhecimento")
        .eq("disciplina_id", input.disciplina_id)
        .order("created_at", { ascending: false })
        .limit(5);
      const { data: discAtual } = await supabase
        .from("disciplinas")
        .select("peso_atual")
        .eq("id", input.disciplina_id)
        .single();

      let ajuste: number | null = null;
      if (discAtual && ult) {
        const novo = calcularAjusteRota(
          Number(discAtual.peso_atual),
          ult.map((u) => ({
            taxa_acerto: u.taxa_acerto != null ? Number(u.taxa_acerto) : null,
            percepcao_conhecimento: u.percepcao_conhecimento,
          })),
        );
        if (Math.abs(novo - Number(discAtual.peso_atual)) > 0.01) {
          await supabase
            .from("disciplinas")
            .update({ peso_atual: novo })
            .eq("id", input.disciplina_id);
          ajuste = novo;
        }
      }

      // 5) Insights
      const insights: Array<{
        tipo: string;
        prioridade: "info" | "acao" | "critico";
        titulo: string;
        mensagem: string;
      }> = [];
      if (zdp) {
        insights.push({
          tipo: "zdp",
          prioridade: "acao",
          titulo: "ZDP detectada 🎯",
          mensagem:
            "Você acertou muito em conteúdo difícil — sinal de Zona de Desenvolvimento Proximal. Avance para o próximo nível de dificuldade.",
        });
      }
      if (ajuste != null) {
        insights.push({
          tipo: "ajuste_rota",
          prioridade: "info",
          titulo: "Peso da disciplina ajustado",
          mensagem: `Sua rota foi recalibrada para ${ajuste.toFixed(2)}× com base nas últimas sessões.`,
        });
      }
      if (input.flow_extra_seg > 120) {
        insights.push({
          tipo: "flow",
          prioridade: "info",
          titulo: "Flow State registrado ⚡",
          mensagem: `Você manteve o foco por +${Math.round(input.flow_extra_seg / 60)}min além do bloco. Excelente!`,
        });
      }
      if (insights.length) {
        await supabase
          .from("insights_ia")
          .insert(insights.map((i) => ({ ...i, usuario_id })));
      }

      return { zdp, ajuste };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sessoes"] });
      qc.invalidateQueries({ queryKey: ["disciplinas"] });
      qc.invalidateQueries({ queryKey: ["revisoes-pendentes"] });
      qc.invalidateQueries({ queryKey: ["insights"] });
    },
  });
}
