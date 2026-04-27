import { useEffect, useState, useCallback } from "react";

// Configurações persistidas no localStorage do dispositivo.
// Não vão ao banco — são preferências locais (som, etc).

export type SomAlarme = "beep" | "sino" | "alerta";

export interface Configuracoes {
  somDescansoAtivo: boolean;
  somDescansoTipo: SomAlarme;
}

const KEY = "painel_estudos_config_v1";

const PADRAO: Configuracoes = {
  somDescansoAtivo: true,
  somDescansoTipo: "beep",
};

function ler(): Configuracoes {
  if (typeof window === "undefined") return PADRAO;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return PADRAO;
    return { ...PADRAO, ...(JSON.parse(raw) as Partial<Configuracoes>) };
  } catch {
    return PADRAO;
  }
}

function escrever(c: Configuracoes) {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(c));
  // notifica outros componentes na mesma aba
  window.dispatchEvent(new CustomEvent("painel-config-mudou"));
}

export function useConfiguracoes() {
  const [config, setConfig] = useState<Configuracoes>(PADRAO);

  useEffect(() => {
    setConfig(ler());
    const handler = () => setConfig(ler());
    window.addEventListener("painel-config-mudou", handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener("painel-config-mudou", handler);
      window.removeEventListener("storage", handler);
    };
  }, []);

  const atualizar = useCallback((patch: Partial<Configuracoes>) => {
    const nova = { ...ler(), ...patch };
    escrever(nova);
    setConfig(nova);
  }, []);

  return { config, atualizar };
}

/** Lê configurações de forma síncrona (sem hook). */
export function lerConfiguracoes(): Configuracoes {
  return ler();
}

/** Toca uma prévia do som configurado. */
export function tocarPreviaSom(tipo: SomAlarme) {
  try {
    const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const params = parametrosSom(tipo);
    let i = 0;
    const tocarUm = () => {
      if (i >= params.repeticoes) {
        setTimeout(() => ctx.close(), 200);
        return;
      }
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = params.frequencia;
      o.type = params.tipoOnda;
      g.gain.value = params.volume;
      o.connect(g).connect(ctx.destination);
      o.start();
      o.stop(ctx.currentTime + params.duracao);
      i += 1;
      setTimeout(tocarUm, params.intervalo);
    };
    tocarUm();
  } catch {
    // ignore
  }
}

export function parametrosSom(tipo: SomAlarme) {
  switch (tipo) {
    case "sino":
      return { frequencia: 880, tipoOnda: "triangle" as OscillatorType, volume: 0.18, duracao: 0.6, intervalo: 900, repeticoes: 3 };
    case "alerta":
      return { frequencia: 440, tipoOnda: "square" as OscillatorType, volume: 0.12, duracao: 0.25, intervalo: 350, repeticoes: 5 };
    case "beep":
    default:
      return { frequencia: 660, tipoOnda: "sine" as OscillatorType, volume: 0.15, duracao: 0.4, intervalo: 700, repeticoes: 4 };
  }
}
