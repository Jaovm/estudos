import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Bell, FileDown, Pause, Play, Plus, Square, Sparkles, Target, TrendingDown } from "lucide-react";
import { useDisciplinas, useCicloAtual, useRegenerarCiclo, useAvancarCiclo } from "@/hooks/useDisciplinas";
import { useInsights, useSessoes } from "@/hooks/useSessoes";
import { useCronometro, formatarTempo, type ModoCronometro } from "@/hooks/useCronometro";
import { useTituloCronometro } from "@/hooks/useTituloCronometro";
import { Button } from "@/components/ui/button";
import { ModalPosSessao } from "@/components/estudar/ModalPosSessao";
import { OverlayDescanso } from "@/components/estudar/OverlayDescanso";
import { exportarCicloPdf } from "@/lib/exportarPdf";
import { sugerirQuebraPomodoro } from "@/lib/algoritmos";
import { toast } from "sonner";

export const Route = createFileRoute("/estudar")({
  head: () => ({
    meta: [
      { title: "Estudar — Painel de Estudos" },
      { name: "description", content: "Painel de execução com cronômetro, Pomodoro e detecção de Flow State." },
    ],
  }),
  component: EstudarPage,
});

function EstudarPage() {
  const { data: disciplinas = [] } = useDisciplinas();
  const { data: ciclo } = useCicloAtual();
  const { data: insights = [] } = useInsights();
  const { data: sessoes = [] } = useSessoes();
  const regenerar = useRegenerarCiclo();
  const avancar = useAvancarCiclo();
  

  const [modo, setModo] = useState<ModoCronometro>("pomodoro");
  const [duracao, setDuracao] = useState(25);
  const [blocoNum, setBlocoNum] = useState(1);
  const cron = useCronometro({ modo, duracaoMin: duracao });

  // Title dinâmico (Req H)
  useTituloCronometro(cron.tempoSeg, cron.rodando);

  const [mostrarModal, setMostrarModal] = useState(false);
  const [mostrarManual, setMostrarManual] = useState(false);
  const [mostrarDescanso, setMostrarDescanso] = useState(false);
  // Bug-fix Tarefa 2: snapshot da próxima matéria, capturado no instante em que
  // o overlay de descanso é aberto. Sem o snapshot, `proxima` recalcula a
  // partir do `ciclo.posicao_atual` JÁ avançado e exibe a matéria errada
  // (pula uma posição porque `avancar` é assíncrono).
  const [proximaSnapshot, setProximaSnapshot] = useState<{ nome: string; cor: string } | null>(null);

  // Disciplina atual a partir do ciclo
  const atual = useMemo(() => {
    if (!ciclo || ciclo.sequencia.length === 0) return null;
    const id = ciclo.sequencia[ciclo.posicao_atual % ciclo.sequencia.length];
    return disciplinas.find((d) => d.id === id) ?? null;
  }, [ciclo, disciplinas]);

  // Tarefa 2: a "próxima matéria" deve ser estritamente
  // sequencia_intercalada[currentIndex + 1]. Se for a última, indica início
  // da próxima rodada (volta para o índice 0).
  const proxima = useMemo(() => {
    if (!ciclo || ciclo.sequencia.length === 0) return null;
    const seq = ciclo.sequencia;
    const currentIndex = ciclo.posicao_atual;
    const proxIndex = currentIndex + 1;
    const fimDoCiclo = proxIndex >= seq.length;
    const id = fimDoCiclo ? seq[0] : seq[proxIndex];
    const disc = disciplinas.find((d) => d.id === id) ?? null;
    return disc ? { disc, fimDoCiclo } : null;
  }, [ciclo, disciplinas]);

  const totalRodada = ciclo?.sequencia.length ?? 0;
  const progressoPct = totalRodada > 0 ? Math.round(((ciclo!.posicao_atual) / totalRodada) * 100) : 0;

  // Contiguidade Espacial (Mayer): estatísticas da disciplina atual ao lado do cronômetro
  const statsAtual = useMemo(() => {
    if (!atual) return null;
    const minhas = sessoes.filter((s) => s.disciplina_id === atual.id).slice(0, 5);
    if (minhas.length === 0) return { sessoes: 0, taxa: null as number | null, acertos: 0, questoes: 0 };
    const acertos = minhas.reduce((a, s) => a + (s.total_acertos ?? 0), 0);
    const questoes = minhas.reduce((a, s) => a + (s.total_questoes ?? 0), 0);
    const validas = minhas.filter((s) => s.taxa_acerto != null);
    const taxa =
      validas.length > 0
        ? (validas.reduce((a, b) => a + Number(b.taxa_acerto ?? 0), 0) / validas.length) * 100
        : null;
    return { sessoes: minhas.length, taxa, acertos, questoes };
  }, [atual, sessoes]);

  // Ajuste de Rota por Desempenho: sugere quebrar Pomodoro 25min se taxa cai
  const sugestaoPomodoro = useMemo(() => {
    if (!atual) return null;
    const ultimasTaxas = sessoes
      .filter((s) => s.disciplina_id === atual.id && s.taxa_acerto != null)
      .slice(0, 3)
      .map((s) => Number(s.taxa_acerto));
    return sugerirQuebraPomodoro(duracao, ultimasTaxas);
  }, [atual, sessoes, duracao]);

  const tempoLabel = modo === "pomodoro"
    ? cron.tempoSeg > duracao * 60
      ? `+${formatarTempo(cron.tempoSeg - duracao * 60)}`
      : formatarTempo(cron.restanteSeg)
    : formatarTempo(cron.tempoSeg);

  function encerrarBloco() {
    cron.pausar();
    setMostrarModal(true);
  }

  function onExportarPdf() {
    if (!ciclo) return;
    const mapa = new Map(disciplinas.map((d) => [d.id, { nome: d.nome, tipo_cognitivo: d.tipo_cognitivo }]));
    exportarCicloPdf(ciclo.rodada, ciclo.sequencia, ciclo.posicao_atual, mapa);
  }

  // Sem disciplinas
  if (disciplinas.length === 0) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center">
        <span className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Sparkles className="h-5 w-5" />
        </span>
        <h1 className="text-2xl font-semibold tracking-tight">Vamos começar?</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Cadastre suas disciplinas para a IA gerar seu primeiro ciclo de estudos.
        </p>
        <Button asChild className="mt-6">
          <Link to="/disciplinas">Ir para Disciplinas</Link>
        </Button>
      </div>
    );
  }

  // Sem ciclo gerado
  if (!ciclo) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Pronto para gerar seu ciclo?</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          A IA vai intercalar suas disciplinas com base nos pesos atuais.
        </p>
        <Button onClick={() => regenerar.mutate()} className="mt-6" disabled={regenerar.isPending}>
          <Sparkles className="mr-2 h-4 w-4" /> Gerar ciclo
        </Button>
      </div>
    );
  }

  const naoLidos = insights.filter((i) => !i.lido).length;
  const blocosFeitos = ciclo.posicao_atual;

  // Progresso por disciplina — Req G: ordem da sequência da IA (dedupe preservando ordem)
  const idsOrdemIA: string[] = [];
  const vistos = new Set<string>();
  for (const id of ciclo.sequencia) {
    if (!vistos.has(id)) {
      vistos.add(id);
      idsOrdemIA.push(id);
    }
  }
  const progressoPorDisc = idsOrdemIA
    .map((id) => {
      const disc = disciplinas.find((d) => d.id === id);
      if (!disc) return null;
      const total = ciclo.sequencia.filter((x) => x === id).length;
      const feitos = ciclo.sequencia.slice(0, ciclo.posicao_atual).filter((x) => x === id).length;
      return { disc, total, feitos, pct: total > 0 ? feitos / total : 0 };
    })
    .filter((x): x is { disc: typeof disciplinas[number]; total: number; feitos: number; pct: number } => x !== null);

  // Req B: tempo cronometrado total (sem truncar)
  const tempoLiquidoMin = Math.max(1, Math.round(cron.tempoSeg / 60));

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      {/* Topo: rodada e progresso — Req 3: empilha em mobile, lado a lado em sm+ */}
      <div className="mb-6 flex flex-col gap-3 text-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="text-muted-foreground">
          Rodada <span className="font-medium text-foreground">{ciclo.rodada}</span> ·{" "}
          <span className="font-medium text-foreground">{progressoPct}%</span> concluída
          <span className="ml-2 text-muted-foreground/70">({blocosFeitos}/{totalRodada} blocos)</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setMostrarManual(true)}
            className="h-9 flex-1 sm:flex-none"
          >
            <Plus className="mr-1.5 h-4 w-4" /> Registro manual
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={onExportarPdf}
            className="h-9 flex-1 sm:flex-none"
          >
            <FileDown className="mr-1.5 h-4 w-4" /> Exportar PDF
          </Button>
          <Link
            to="/analise"
            className="relative grid h-9 w-9 shrink-0 place-items-center rounded-full border border-border text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
            aria-label="Insights"
          >
            <Bell className="h-4 w-4" />
            {naoLidos > 0 && (
              <span className="absolute -top-1 -right-1 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-medium text-primary-foreground">
                {naoLidos}
              </span>
            )}
          </Link>
        </div>
      </div>

      {/* Card central */}
      <div className="rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
        {atual ? (
          <>
            <div className="flex items-center justify-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ backgroundColor: atual.cor }}
              />
              {atual.tipo_cognitivo === "exatas" ? "Exatas · Lógica" : atual.tipo_cognitivo === "humanas" ? "Humanas · Leitura" : "Híbrida"}
            </div>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-foreground">
              {atual.nome}
            </h1>
            {atual.ultimo_topico && (
              <p className="mt-1 text-sm text-muted-foreground">
                Continuar: <span className="text-foreground">{atual.ultimo_topico}</span>
              </p>
            )}
          </>
        ) : (
          <p className="text-muted-foreground">Sem disciplina ativa no ciclo.</p>
        )}

        {/* Modo */}
        <div className="mt-6 inline-flex rounded-full border border-border bg-background p-1">
          {(["pomodoro", "livre"] as ModoCronometro[]).map((m) => (
            <button
              key={m}
              onClick={() => setModo(m)}
              className={`rounded-full px-4 py-1 text-xs font-medium transition-colors ${
                modo === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {m === "pomodoro" ? "Pomodoro" : "Livre"}
            </button>
          ))}
        </div>

        {/* Cronômetro */}
        <div className="my-8">
          <div
            className={`mx-auto font-mono text-7xl font-light tracking-tight ${
              cron.flowAtivo ? "text-flow" : "text-foreground"
            }`}
          >
            {tempoLabel}
          </div>
          {cron.flowAtivo && (
            <div className="mt-2 inline-flex items-center gap-2 rounded-full border border-flow/30 bg-flow/10 px-3 py-1 text-xs font-medium text-flow">
              ⚡ Flow State detectado +{Math.floor(cron.flowExtraSeg / 60)}min
            </div>
          )}

          {modo === "pomodoro" && (
            <>
              <div className="mt-3 text-xs text-muted-foreground">
                Bloco {blocoNum} de 4
              </div>
              <div className="mt-2 flex items-center justify-center gap-1.5">
                {[1, 2, 3, 4].map((n) => (
                  <span
                    key={n}
                    className={`h-2 w-2 rounded-full ${n <= blocoNum ? "bg-primary" : "bg-muted"}`}
                  />
                ))}
              </div>
              <div className="mt-3 inline-flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Duração:</span>
                <select
                  value={duracao}
                  onChange={(e) => setDuracao(Number(e.target.value))}
                  className="rounded-md border border-border bg-background px-2 py-1 text-xs"
                  disabled={cron.rodando || cron.tempoSeg > 0}
                >
                  <option value={15}>15 min</option>
                  <option value={25}>25 min</option>
                  <option value={45}>45 min</option>
                  <option value={50}>50 min</option>
                </select>
              </div>
            </>
          )}
        </div>

        {/* Contiguidade espacial: feedback imediato ao lado do cronômetro */}
        {statsAtual && statsAtual.sessoes > 0 && (
          <div className="mb-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs">
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <Target className="h-3.5 w-3.5" />
              Taxa recente:{" "}
              <span
                className={`font-mono font-medium ${
                  statsAtual.taxa == null
                    ? "text-foreground"
                    : statsAtual.taxa >= 70
                    ? "text-success"
                    : statsAtual.taxa >= 60
                    ? "text-foreground"
                    : "text-destructive"
                }`}
              >
                {statsAtual.taxa != null ? `${Math.round(statsAtual.taxa)}%` : "—"}
              </span>
            </span>
            <span className="text-muted-foreground">
              Acertos:{" "}
              <span className="font-mono font-medium text-foreground">
                {statsAtual.acertos}/{statsAtual.questoes || "—"}
              </span>
            </span>
            <span className="text-muted-foreground">
              Últimas{" "}
              <span className="font-medium text-foreground">{statsAtual.sessoes}</span>{" "}
              sessões
            </span>
          </div>
        )}

        {/* Sugestão de quebra Pomodoro (Ajuste de Rota) */}
        {sugestaoPomodoro && !cron.rodando && (
          <div className="mb-6 mx-auto max-w-md rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-warning-foreground">
            <div className="flex items-start gap-2">
              <TrendingDown className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <div className="flex-1 text-left">
                <span className="font-medium">Taxa de acerto baixa.</span>{" "}
                Considere reduzir para {sugestaoPomodoro}min para aliviar a carga cognitiva.
                <button
                  onClick={() => setDuracao(sugestaoPomodoro)}
                  className="ml-2 underline hover:no-underline"
                >
                  Aplicar
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Botões */}
        <div className="flex items-center justify-center gap-3">
          {!cron.rodando ? (
            <Button onClick={cron.iniciar} size="lg" className="min-w-32">
              <Play className="mr-2 h-4 w-4" /> {cron.tempoSeg > 0 ? "Continuar" : "Iniciar"}
            </Button>
          ) : (
            <Button onClick={cron.pausar} size="lg" variant="outline" className="min-w-32">
              <Pause className="mr-2 h-4 w-4" /> Pausar
            </Button>
          )}
          <Button onClick={encerrarBloco} size="lg" variant="secondary" disabled={cron.tempoSeg < 5}>
            <Square className="mr-2 h-4 w-4" /> Encerrei o bloco
          </Button>
        </div>
      </div>

      {/* Barra inferior: progresso por disciplina + próxima */}
      <div className="mt-6 rounded-xl border border-border bg-card p-5">
        <div className="mb-3 flex items-center justify-between text-xs">
          <span className="font-medium text-foreground">Progresso da rodada</span>
          {proxima && (
            <span className="text-muted-foreground">
              A seguir:{" "}
              <span className="text-foreground">
                {proxima.fimDoCiclo ? `${proxima.disc.nome} (próxima rodada)` : proxima.disc.nome}
              </span>
            </span>
          )}
        </div>
        <div className="space-y-2">
          {progressoPorDisc.map(({ disc, feitos, total, pct }) => (
            <div key={disc.id}>
              <div className="mb-1 flex justify-between text-[11px] text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span
                    className="inline-block h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: disc.cor }}
                  />
                  {disc.nome}
                </span>
                <span>{feitos}/{total}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full transition-all"
                  style={{ width: `${pct * 100}%`, backgroundColor: disc.cor }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {atual && (
        <ModalPosSessao
          open={mostrarModal}
          onOpenChange={setMostrarModal}
          disciplina={atual}
          tempoLiquidoMin={tempoLiquidoMin}
          flowExtraSeg={cron.flowExtraSeg}
          metodoSugerido={modo === "pomodoro" ? "Videoaula" : "Videoaula"}
          onConfirmado={() => {
            setMostrarModal(false);
            cron.reset();
            setBlocoNum((b) => (b >= 4 ? 1 : b + 1));
            avancar.mutate(ciclo.id);
          }}
          onConfirmadoComDescanso={() => {
            // Tarefa 2: capturar a próxima matéria ANTES de avançar o ciclo,
            // garantindo que o overlay exiba sequencia[currentIndex + 1] e
            // não sequencia[posicao_avancada + 1].
            if (proxima) {
              setProximaSnapshot({
                nome: proxima.fimDoCiclo
                  ? `${proxima.disc.nome} (próxima rodada)`
                  : proxima.disc.nome,
                cor: proxima.disc.cor,
              });
            } else {
              setProximaSnapshot(null);
            }
            setMostrarModal(false);
            cron.reset();
            setBlocoNum((b) => (b >= 4 ? 1 : b + 1));
            avancar.mutate(ciclo.id);
            setMostrarDescanso(true);
          }}
        />
      )}

      {/* Modal manual (Req K) */}
      <ModalPosSessao
        open={mostrarManual}
        onOpenChange={setMostrarManual}
        disciplina={null}
        tempoLiquidoMin={0}
        flowExtraSeg={0}
        metodoSugerido="Revisão"
        modoManual
        disciplinasDisponiveis={disciplinas}
        onConfirmado={() => setMostrarManual(false)}
      />

      {mostrarDescanso && (
        <OverlayDescanso
          flowExtraSeg={cron.flowExtraSeg}
          onFechar={() => {
            setMostrarDescanso(false);
            setProximaSnapshot(null);
          }}
          proximaDisciplina={proximaSnapshot}
        />
      )}
    </div>
  );
}
