import { useEffect, useRef, useState } from "react";
import { Coffee, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatarTempo } from "@/hooks/useCronometro";
import { lerConfiguracoes, parametrosSom } from "@/hooks/useConfiguracoes";

interface Props {
  flowExtraSeg: number;
  onFechar: () => void;
  proximaDisciplina?: { nome: string; cor: string } | null;
}

export function OverlayDescanso({ flowExtraSeg, onFechar, proximaDisciplina }: Props) {
  const [iniciado, setIniciado] = useState(false);
  const [restante, setRestante] = useState(5 * 60);
  const [tocando, setTocando] = useState(false);
  const audioRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    if (!iniciado) return;
    const t = setInterval(() => {
      setRestante((r) => {
        if (r <= 1) {
          clearInterval(t);
          setTocando(true);
          tocarAlarme();
          return 0;
        }
        return r - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [iniciado]);

  function tocarAlarme() {
    // Lê preferências do usuário (som ativo? qual som?)
    const cfg = lerConfiguracoes();
    if (!cfg.somDescansoAtivo) return;
    try {
      const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const p = parametrosSom(cfg.somDescansoTipo);
      let stopped = false;
      const beep = () => {
        if (stopped) return;
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.frequency.value = p.frequencia;
        o.type = p.tipoOnda;
        g.gain.value = p.volume;
        o.connect(g).connect(ctx.destination);
        o.start();
        o.stop(ctx.currentTime + p.duracao);
        setTimeout(beep, p.intervalo);
      };
      beep();
      audioRef.current = {
        stop: () => {
          stopped = true;
          ctx.close();
        },
      };
    } catch {
      // ignore
    }
  }

  function fechar() {
    audioRef.current?.stop();
    onFechar();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/95 backdrop-blur-sm">
      <button
        onClick={fechar}
        className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full border border-border text-muted-foreground hover:bg-accent"
        aria-label="Fechar"
      >
        <X className="h-4 w-4" />
      </button>

      <div className="text-center">
        {flowExtraSeg > 120 && (
          <div className="mx-auto mb-4 inline-flex items-center gap-2 rounded-full border border-flow/30 bg-flow/10 px-3 py-1 text-xs font-medium text-flow">
            ⚡ Flow State detectado +{Math.floor(flowExtraSeg / 60)}min
          </div>
        )}
        <h2 className="text-2xl font-semibold tracking-tight">Hora de descansar</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {iniciado
            ? "Sua mente está consolidando o aprendizado."
            : "Escolha quanto tempo deseja descansar."}
        </p>

        {proximaDisciplina && (
          <div className="mx-auto mt-5 inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm shadow-sm">
            <span className="text-xs uppercase tracking-wider text-muted-foreground">Próxima matéria:</span>
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: proximaDisciplina.cor }}
            />
            <span className="font-medium text-foreground">{proximaDisciplina.nome}</span>
          </div>
        )}

        {!iniciado && (
          <div className="mt-6 flex items-center justify-center gap-2">
            {[3, 5, 10, 15].map((m) => {
              const ativo = restante === m * 60;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => setRestante(m * 60)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                    ativo
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {m} min
                </button>
              );
            })}
          </div>
        )}

        <div className="my-10 font-mono text-7xl font-light text-foreground">
          {formatarTempo(restante)}
        </div>

        {!iniciado ? (
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button variant="ghost" size="lg" onClick={fechar}>
              Pular descanso
            </Button>
            <Button size="lg" onClick={() => setIniciado(true)}>
              <Coffee className="mr-2 h-4 w-4" /> Estou descansando
            </Button>
          </div>
        ) : tocando ? (
          <Button size="lg" onClick={fechar} variant="default">
            Voltar a estudar
          </Button>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Levante, respire, hidrate-se. O alarme tocará ao final.
            </p>
            <Button variant="ghost" size="sm" onClick={fechar}>
              Pular descanso
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
