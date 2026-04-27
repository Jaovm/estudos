import { useEffect, useRef, useState, useCallback } from "react";

export type ModoCronometro = "pomodoro" | "livre";

interface Opts {
  modo: ModoCronometro;
  duracaoMin?: number; // pomodoro
}

/**
 * Cronômetro com encerramento manual.
 * - Pomodoro: contagem regressiva. Após terminar, continua incrementando "tempoExtra" (Flow).
 * - Livre: contagem progressiva.
 * O encerramento é sempre manual (parar) — registra tempoLiquidoSeg e flowExtraSeg.
 */
export function useCronometro({ modo, duracaoMin = 25 }: Opts) {
  const [rodando, setRodando] = useState(false);
  const [tempoSeg, setTempoSeg] = useState(0); // tempo decorrido total
  const ultimoTickRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  const reset = useCallback(() => {
    setRodando(false);
    setTempoSeg(0);
    ultimoTickRef.current = null;
  }, []);

  useEffect(() => {
    reset();
  }, [modo, duracaoMin, reset]);

  useEffect(() => {
    if (!rodando) return;
    let cancelado = false;
    function tick() {
      if (cancelado) return;
      const agora = performance.now();
      if (ultimoTickRef.current == null) ultimoTickRef.current = agora;
      const delta = (agora - ultimoTickRef.current) / 1000;
      ultimoTickRef.current = agora;
      setTempoSeg((t) => t + delta);
      rafRef.current = requestAnimationFrame(tick);
    }
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      cancelado = true;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      ultimoTickRef.current = null;
    };
  }, [rodando]);

  const iniciar = () => setRodando(true);
  const pausar = () => setRodando(false);

  const duracaoSeg = duracaoMin * 60;
  const restanteSeg = modo === "pomodoro" ? Math.max(0, duracaoSeg - tempoSeg) : 0;
  const passouAlvo = modo === "pomodoro" && tempoSeg > duracaoSeg;
  const flowExtraSeg = passouAlvo ? Math.floor(tempoSeg - duracaoSeg) : 0;
  const flowAtivo = flowExtraSeg > 120;

  return {
    rodando,
    tempoSeg: Math.floor(tempoSeg),
    restanteSeg: Math.floor(restanteSeg),
    flowExtraSeg,
    flowAtivo,
    iniciar,
    pausar,
    reset,
  };
}

export function formatarTempo(seg: number) {
  const m = Math.floor(seg / 60);
  const s = Math.floor(seg % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
