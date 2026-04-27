export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      ciclos_continuos: {
        Row: {
          ativo: boolean
          created_at: string
          id: string
          posicao_atual: number
          rodada: number
          sequencia: Json
          updated_at: string
          usuario_id: string
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          id?: string
          posicao_atual?: number
          rodada?: number
          sequencia: Json
          updated_at?: string
          usuario_id: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          id?: string
          posicao_atual?: number
          rodada?: number
          sequencia?: Json
          updated_at?: string
          usuario_id?: string
        }
        Relationships: []
      }
      disciplinas: {
        Row: {
          ativo: boolean
          cor: string
          created_at: string
          id: string
          inibir_ciclo: boolean
          nivel_conhecimento: string
          nome: string
          peso_atual: number
          tipo_cognitivo: string
          ultimo_topico: string | null
          updated_at: string
          usuario_id: string
        }
        Insert: {
          ativo?: boolean
          cor?: string
          created_at?: string
          id?: string
          inibir_ciclo?: boolean
          nivel_conhecimento: string
          nome: string
          peso_atual?: number
          tipo_cognitivo: string
          ultimo_topico?: string | null
          updated_at?: string
          usuario_id: string
        }
        Update: {
          ativo?: boolean
          cor?: string
          created_at?: string
          id?: string
          inibir_ciclo?: boolean
          nivel_conhecimento?: string
          nome?: string
          peso_atual?: number
          tipo_cognitivo?: string
          ultimo_topico?: string | null
          updated_at?: string
          usuario_id?: string
        }
        Relationships: []
      }
      insights_ia: {
        Row: {
          created_at: string
          id: string
          lido: boolean
          mensagem: string
          payload: Json | null
          prioridade: string
          tipo: string
          titulo: string
          usuario_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          lido?: boolean
          mensagem: string
          payload?: Json | null
          prioridade?: string
          tipo: string
          titulo: string
          usuario_id: string
        }
        Update: {
          created_at?: string
          id?: string
          lido?: boolean
          mensagem?: string
          payload?: Json | null
          prioridade?: string
          tipo?: string
          titulo?: string
          usuario_id?: string
        }
        Relationships: []
      }
      notas_fixas: {
        Row: {
          conteudo: string
          cor: string
          created_at: string
          id: string
          updated_at: string
          usuario_id: string
        }
        Insert: {
          conteudo: string
          cor?: string
          created_at?: string
          id?: string
          updated_at?: string
          usuario_id: string
        }
        Update: {
          conteudo?: string
          cor?: string
          created_at?: string
          id?: string
          updated_at?: string
          usuario_id?: string
        }
        Relationships: []
      }
      revisoes_agendadas: {
        Row: {
          created_at: string
          data_agendada: string
          disciplina_id: string
          ease: number
          id: string
          intervalo_dias: number
          ordem: number
          sessao_id: string
          status: string
          topico: string
          usuario_id: string
        }
        Insert: {
          created_at?: string
          data_agendada: string
          disciplina_id: string
          ease?: number
          id?: string
          intervalo_dias?: number
          ordem?: number
          sessao_id: string
          status?: string
          topico: string
          usuario_id: string
        }
        Update: {
          created_at?: string
          data_agendada?: string
          disciplina_id?: string
          ease?: number
          id?: string
          intervalo_dias?: number
          ordem?: number
          sessao_id?: string
          status?: string
          topico?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "revisoes_agendadas_disciplina_id_fkey"
            columns: ["disciplina_id"]
            isOneToOne: false
            referencedRelation: "disciplinas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "revisoes_agendadas_sessao_id_fkey"
            columns: ["sessao_id"]
            isOneToOne: false
            referencedRelation: "sessoes_estudo"
            referencedColumns: ["id"]
          },
        ]
      }
      sessoes_estudo: {
        Row: {
          created_at: string
          dificuldade: string
          disciplina_id: string
          flow_extra_seg: number
          id: string
          inicio_em: string | null
          metodo: string
          percepcao_conhecimento: number
          srs_ativo: boolean
          taxa_acerto: number | null
          tempo_liquido_min: number
          topico: string
          total_acertos: number
          total_questoes: number
          usuario_id: string
          zdp_detectada: boolean
        }
        Insert: {
          created_at?: string
          dificuldade: string
          disciplina_id: string
          flow_extra_seg?: number
          id?: string
          inicio_em?: string | null
          metodo: string
          percepcao_conhecimento: number
          srs_ativo?: boolean
          taxa_acerto?: number | null
          tempo_liquido_min: number
          topico: string
          total_acertos?: number
          total_questoes?: number
          usuario_id: string
          zdp_detectada?: boolean
        }
        Update: {
          created_at?: string
          dificuldade?: string
          disciplina_id?: string
          flow_extra_seg?: number
          id?: string
          inicio_em?: string | null
          metodo?: string
          percepcao_conhecimento?: number
          srs_ativo?: boolean
          taxa_acerto?: number | null
          tempo_liquido_min?: number
          topico?: string
          total_acertos?: number
          total_questoes?: number
          usuario_id?: string
          zdp_detectada?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "sessoes_estudo_disciplina_id_fkey"
            columns: ["disciplina_id"]
            isOneToOne: false
            referencedRelation: "disciplinas"
            referencedColumns: ["id"]
          },
        ]
      }
      tarefas_agenda: {
        Row: {
          concluida: boolean
          conteudo: string
          created_at: string
          data_agenda: string
          id: string
          updated_at: string
          usuario_id: string
        }
        Insert: {
          concluida?: boolean
          conteudo: string
          created_at?: string
          data_agenda: string
          id?: string
          updated_at?: string
          usuario_id: string
        }
        Update: {
          concluida?: boolean
          conteudo?: string
          created_at?: string
          data_agenda?: string
          id?: string
          updated_at?: string
          usuario_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
