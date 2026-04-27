import { Pencil, Trash2 } from "lucide-react";
import type { Disciplina } from "@/hooks/useDisciplinas";
import { Switch } from "@/components/ui/switch";
import type { NivelConhecimento } from "@/lib/algoritmos";

const NIVEIS: { value: NivelConhecimento; label: string }[] = [
  { value: "nenhum", label: "Nenhum" },
  { value: "baixo", label: "Baixo" },
  { value: "medio", label: "Médio" },
  { value: "bom", label: "Bom" },
  { value: "alto", label: "Alto" },
];

const TIPOS_LABEL: Record<string, string> = {
  exatas: "Exatas · Lógica",
  humanas: "Humanas · Leitura",
  hibrida: "Híbrida",
};

// Sinalização cognitiva: cor suave por categoria — o cérebro identifica
// o TIPO de esforço antes de ler o nome (Princípio de Coerência de Mayer)
const TIPO_ACCENT: Record<string, string> = {
  exatas: "var(--color-primary)",
  humanas: "var(--color-accent)",
  hibrida: "var(--color-flow)",
};

interface Props {
  disciplina: Disciplina;
  onMudarNivel: (n: NivelConhecimento) => void;
  onMudarInibir: (v: boolean) => void;
  onRemover: () => void;
  onEditar?: () => void;
}

export function DisciplinaCard({ disciplina, onMudarNivel, onMudarInibir, onRemover, onEditar }: Props) {
  const inibida = !!disciplina.inibir_ciclo;
  const accent = TIPO_ACCENT[disciplina.tipo_cognitivo] ?? "var(--color-muted-foreground)";
  return (
    <div
      className={`relative overflow-hidden rounded-xl border border-border bg-card p-5 shadow-sm transition-all hover:shadow ${
        inibida ? "opacity-70" : ""
      }`}
    >
      {/* Faixa lateral: sinalização cognitiva suave (categoria de esforço) */}
      <span
        aria-hidden
        className="absolute inset-y-0 left-0 w-1"
        style={{ backgroundColor: accent, opacity: 0.5 }}
      />
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className="inline-block h-3 w-3 rounded-full"
            style={{ backgroundColor: disciplina.cor }}
            aria-hidden
          />
          <div>
            <h3 className="text-sm font-semibold leading-tight text-foreground">
              {disciplina.nome}
            </h3>
            <p className="text-xs text-muted-foreground">
              {TIPOS_LABEL[disciplina.tipo_cognitivo] ?? disciplina.tipo_cognitivo}
              {inibida && (
                <span className="ml-2 rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                  Inibida
                </span>
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {onEditar && (
            <button
              onClick={onEditar}
              className="rounded-md p-1 text-muted-foreground/60 transition-colors hover:bg-accent hover:text-foreground"
              aria-label="Editar"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            onClick={onRemover}
            className="rounded-md p-1 text-muted-foreground/60 transition-colors hover:bg-destructive/10 hover:text-destructive"
            aria-label="Remover"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap gap-1">
        {NIVEIS.map((n) => (
          <button
            key={n.value}
            onClick={() => onMudarNivel(n.value)}
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
              disciplina.nivel_conhecimento === n.value
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background text-muted-foreground hover:text-foreground"
            }`}
          >
            {n.label}
          </button>
        ))}
      </div>

      {/* Toggle sem moldura extra — reduz ruído visual */}
      <div className="flex items-center justify-between pt-1">
        <span className="text-xs text-muted-foreground">Inibir do ciclo</span>
        <Switch checked={inibida} onCheckedChange={onMudarInibir} />
      </div>
    </div>
  );
}
