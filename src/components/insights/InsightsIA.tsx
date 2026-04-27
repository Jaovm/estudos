import { useEffect, useMemo, useState } from "react";
import { Brain, ChevronDown, ChevronUp, Trash2 } from "lucide-react";
import confetti from "canvas-confetti";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  useDisciplinas,
  useAtualizarNivel,
  useRegenerarCiclo,
  type Disciplina,
} from "@/hooks/useDisciplinas";
import { useSessoes } from "@/hooks/useSessoes";
import type { NivelConhecimento } from "@/lib/algoritmos";

// Escala oficial (ordenada do menor para o maior)
const ESCALA: NivelConhecimento[] = ["nenhum", "baixo", "medio", "bom", "alto"];
const LABELS: Record<NivelConhecimento, string> = {
  nenhum: "Nenhum",
  baixo: "Baixo",
  medio: "Médio",
  bom: "Bom",
  alto: "Alto",
};

type Direcao = "subir" | "descer";

interface Sugestao {
  id: string; // id estável para dispensar/aceitar (= disciplina.id + direcao)
  disciplina: Disciplina;
  direcao: Direcao;
  nivelDe: NivelConhecimento;
  nivelPara: NivelConhecimento;
  motivo: string;
  frase: string;
}

/**
 * Deriva sugestões a partir do desempenho recente.
 *   - taxa média ≥ 80% e ≥ 3 sessões → sugere subir 1 nível
 *   - taxa média < 50% e ≥ 3 sessões → sugere descer 1 nível
 */
function derivarSugestoes(
  disciplinas: Disciplina[],
  sessoesAll: { disciplina_id: string; taxa_acerto: number | string | null }[],
): Sugestao[] {
  const sugestoes: Sugestao[] = [];
  for (const d of disciplinas) {
    const minhas = sessoesAll
      .filter((s) => s.disciplina_id === d.id && s.taxa_acerto != null)
      .slice(0, 5);
    if (minhas.length < 3) continue;

    const media =
      minhas.reduce((acc, s) => acc + Number(s.taxa_acerto), 0) / minhas.length;
    const idx = ESCALA.indexOf(d.nivel_conhecimento);

    if (media >= 0.8 && idx < ESCALA.length - 1) {
      const para = ESCALA[idx + 1];
      sugestoes.push({
        id: `${d.id}:subir`,
        disciplina: d,
        direcao: "subir",
        nivelDe: d.nivel_conhecimento,
        nivelPara: para,
        motivo: `Taxa média de ${Math.round(media * 100)}% nas últimas ${minhas.length} sessões.`,
        frase: `Você está voando em ${d.nome}! Sugiro subir para o nível ${LABELS[para]}.`,
      });
    } else if (media < 0.5 && idx > 0) {
      const para = ESCALA[idx - 1];
      sugestoes.push({
        id: `${d.id}:descer`,
        disciplina: d,
        direcao: "descer",
        nivelDe: d.nivel_conhecimento,
        nivelPara: para,
        motivo: `Taxa média de ${Math.round(media * 100)}% indica que vale reforçar a base.`,
        frase: `${d.nome} está pedindo mais cuidado. Sugiro voltar ao nível ${LABELS[para]} para fortalecer a base.`,
      });
    }
  }
  return sugestoes;
}

export function InsightsIA() {
  const { data: disciplinas = [] } = useDisciplinas();
  const { data: sessoes = [] } = useSessoes();
  const atualizarNivel = useAtualizarNivel();
  const regenerar = useRegenerarCiclo();

  const sugestoesDerivadas = useMemo(
    () => derivarSugestoes(disciplinas, sessoes as never),
    [disciplinas, sessoes],
  );

  // ── Estado local: sugestões DISPENSADAS (excluídas) e APLICADAS (aceitas).
  // Mantemos por id para que o card desapareça imediatamente após qualquer
  // ação confirmada e não reapareça enquanto a página estiver aberta.
  const [dispensadas, setDispensadas] = useState<Set<string>>(new Set());
  const [aplicadas, setAplicadas] = useState<Set<string>>(new Set());

  // Quando a lista derivada muda (nova fonte de dados), limpa apenas itens que
  // não existem mais — evita "vazamento" de IDs antigos.
  useEffect(() => {
    const idsAtuais = new Set(sugestoesDerivadas.map((s) => s.id));
    setDispensadas((prev) => new Set([...prev].filter((id) => idsAtuais.has(id))));
    setAplicadas((prev) => new Set([...prev].filter((id) => idsAtuais.has(id))));
  }, [sugestoesDerivadas]);

  // Lista visível = derivadas - dispensadas - aplicadas.
  const sugestoes = useMemo(
    () =>
      sugestoesDerivadas.filter(
        (s) => !dispensadas.has(s.id) && !aplicadas.has(s.id),
      ),
    [sugestoesDerivadas, dispensadas, aplicadas],
  );

  // ── Modais de confirmação
  const [confirmarAceite, setConfirmarAceite] = useState<Sugestao | null>(null);
  const [confirmarExclusao, setConfirmarExclusao] = useState<Sugestao | null>(null);
  const [aplicando, setAplicando] = useState(false);
  const [colapsadas, setColapsadas] = useState(false);

  async function aceitar(s: Sugestao) {
    setAplicando(true);
    // Otimista: remove o card imediatamente para evitar duplo-clique.
    setAplicadas((prev) => new Set(prev).add(s.id));
    setConfirmarAceite(null);
    try {
      await atualizarNivel.mutateAsync({ id: s.disciplina.id, nivel: s.nivelPara });
      // Regenera ciclo (preserva sessões de hoje).
      await regenerar.mutateAsync();
      if (s.direcao === "subir") {
        confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
      }
      toast.success(`Nível ajustado para ${LABELS[s.nivelPara]}`);
    } catch (err) {
      // Reverte se falhar
      setAplicadas((prev) => {
        const next = new Set(prev);
        next.delete(s.id);
        return next;
      });
      toast.error("Falha ao aplicar ajuste", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setAplicando(false);
    }
  }

  function excluir(s: Sugestao) {
    // Apenas dispensa local — não toca em níveis nem regenera ciclo.
    setDispensadas((prev) => new Set(prev).add(s.id));
    setConfirmarExclusao(null);
    toast("Sugestão dispensada");
  }

  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Brain className="h-4 w-4 text-primary" /> Insights da IA
          {sugestoes.length > 0 && (
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
              {sugestoes.length}
            </span>
          )}
        </h2>
        {sugestoes.length > 0 && (
          <button
            onClick={() => setColapsadas((v) => !v)}
            className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-accent-foreground"
            aria-label={colapsadas ? "Expandir" : "Recolher"}
          >
            {colapsadas ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
          </button>
        )}
      </div>

      {sugestoes.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          Sem sugestões no momento. A IA precisa de pelo menos 3 sessões com questões para
          começar a recomendar ajustes de nível.
        </p>
      ) : colapsadas ? null : (
        <ul className="space-y-2">
          {sugestoes.map((s) => (
            <li
              key={s.id}
              className={`flex flex-col gap-3 rounded-md border p-3 text-sm ${
                s.direcao === "subir"
                  ? "border-success/40 bg-success/5"
                  : "border-warning/40 bg-warning/5"
              }`}
            >
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: s.disciplina.cor }}
                  />
                  <span className="font-medium text-foreground">{s.frase}</span>
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {s.motivo}{" "}
                  <span className="font-mono text-foreground/80">
                    {LABELS[s.nivelDe]} → {LABELS[s.nivelPara]}
                  </span>
                </div>
              </div>
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setConfirmarExclusao(s)}
                  className="w-full text-destructive hover:bg-destructive/10 hover:text-destructive sm:w-auto"
                >
                  <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                  Excluir
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setConfirmarAceite(s)}
                  className="w-full sm:w-auto"
                >
                  Aceitar
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Confirmação: ACEITAR (atualiza nível + regenera ciclo) */}
      <AlertDialog
        open={!!confirmarAceite}
        onOpenChange={(o) => !o && !aplicando && setConfirmarAceite(null)}
      >
        <AlertDialogContent className="max-w-[92vw] sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar ajuste de rota?</AlertDialogTitle>
            <AlertDialogDescription>
              Isso atualizará seu nível de conhecimento na aba de disciplinas e regenerará
              seu ciclo atual para aplicar os novos pesos. Suas horas estudadas hoje
              permanecerão intactas.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col-reverse gap-2 sm:flex-row">
            <AlertDialogCancel disabled={aplicando} className="w-full sm:w-auto">
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={aplicando}
              className="w-full sm:w-auto"
              onClick={(e) => {
                e.preventDefault();
                if (confirmarAceite) aceitar(confirmarAceite);
              }}
            >
              {aplicando ? "Aplicando..." : "Confirmar e Regenerar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirmação: EXCLUIR (apenas remove da tela) */}
      <AlertDialog
        open={!!confirmarExclusao}
        onOpenChange={(o) => !o && setConfirmarExclusao(null)}
      >
        <AlertDialogContent className="max-w-[92vw] sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Tem certeza que deseja ignorar esta sugestão?</AlertDialogTitle>
            <AlertDialogDescription>
              O insight será removido apenas desta tela. Seu nível de conhecimento e o
              ciclo atual permanecerão exatamente como estão.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col-reverse gap-2 sm:flex-row">
            <AlertDialogCancel className="w-full sm:w-auto">Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="w-full bg-destructive text-destructive-foreground hover:bg-destructive/90 sm:w-auto"
              onClick={(e) => {
                e.preventDefault();
                if (confirmarExclusao) excluir(confirmarExclusao);
              }}
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
