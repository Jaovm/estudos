import { useEffect } from "react";

function fmtHHMMSS(seg: number): string {
  const h = Math.floor(seg / 3600);
  const m = Math.floor((seg % 3600) / 60);
  const s = Math.floor(seg % 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/**
 * Atualiza o document.title enquanto o cronômetro está rodando.
 * Formato: [HH:MM:SS] Estudar — Painel de Estudos
 * Restaura o title original quando para.
 */
export function useTituloCronometro(tempoSeg: number, rodando: boolean) {
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (!rodando) return;
    const original = document.title;
    document.title = `[${fmtHHMMSS(tempoSeg)}] Estudar — Painel de Estudos`;
    return () => {
      document.title = original;
    };
  }, [tempoSeg, rodando]);
}
