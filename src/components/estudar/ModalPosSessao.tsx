import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";
import { Coffee, Sparkles, Target } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { Disciplina } from "@/hooks/useDisciplinas";
import { useAvancarCicloPorDisciplina } from "@/hooks/useDisciplinas";
import { useConfirmarSessao } from "@/hooks/useSessoes";
import {
  detectarZDP,
  gerarProximasRevisoes,
  type Dificuldade,
} from "@/lib/algoritmos";

const DIFICULDADES: { value: Dificuldade; label: string }[] = [
  { value: "facil", label: "Fácil" },
  { value: "medio", label: "Médio" },
  { value: "dificil", label: "Difícil" },
];

const METODOS = ["Videoaula", "PDF", "Questões", "Revisão", "Resumo"];

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  disciplina: Disciplina | null;
  tempoLiquidoMin: number;
  flowExtraSeg: number;
  metodoSugerido: string;
  onConfirmado: () => void;
  onConfirmadoComDescanso?: () => void;
  modoManual?: boolean;
  disciplinasDisponiveis?: Disciplina[];
}

export function ModalPosSessao({
  open,
  onOpenChange,
  disciplina,
  tempoLiquidoMin,
  flowExtraSeg,
  metodoSugerido,
  onConfirmado,
  onConfirmadoComDescanso,
  modoManual = false,
  disciplinasDisponiveis = [],
}: Props) {
  const confirmar = useConfirmarSessao();
  const avancarPorDisc = useAvancarCicloPorDisciplina();

  const metodoInicial = METODOS.includes(metodoSugerido) ? metodoSugerido : "Videoaula";

  // Helper: data de hoje no formato YYYY-MM-DD respeitando o fuso local.
  const hojeISO = () => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${dd}`;
  };

  const [discId, setDiscId] = useState<string>(disciplina?.id ?? "");
  const [tempo, setTempo] = useState(tempoLiquidoMin);
  const [topico, setTopico] = useState(disciplina?.ultimo_topico ?? "");
  const [metodo, setMetodo] = useState(metodoInicial);
  const [questoes, setQuestoes] = useState(0);
  const [acertos, setAcertos] = useState(0);
  const [dificuldade, setDificuldade] = useState<Dificuldade>("medio");
  const [srs, setSrs] = useState(true);
  // Req O — Data do estudo (registro manual). Default: hoje.
  const [dataEstudo, setDataEstudo] = useState<string>(hojeISO());
  // Tarefa 3: toggle "Contabilizar este tempo no ciclo atual?" sempre visível.
  // Default = true (na data de hoje, faz sentido contar). Para datas passadas,
  // default permanece true se o usuário decidir aplicar ao ciclo.
  const [afetarCiclo, setAfetarCiclo] = useState(true);

  useEffect(() => {
    if (open) {
      setDiscId(disciplina?.id ?? "");
      setTempo(tempoLiquidoMin);
      setTopico(disciplina?.ultimo_topico ?? "");
      setMetodo(METODOS.includes(metodoSugerido) ? metodoSugerido : "Videoaula");
      setQuestoes(0);
      setAcertos(0);
      setDificuldade("medio");
      setSrs(true);
      setDataEstudo(hojeISO());
      setAfetarCiclo(true);
    }
  }, [open, tempoLiquidoMin, disciplina?.id, disciplina?.ultimo_topico, metodoSugerido]);

  const discAtual = useMemo(() => {
    if (disciplina) return disciplina;
    return disciplinasDisponiveis.find((d) => d.id === discId) ?? null;
  }, [disciplina, disciplinasDisponiveis, discId]);

  const taxa = questoes > 0 ? acertos / questoes : 0;
  const zdp = questoes > 0 && detectarZDP(dificuldade, taxa);

  const previewRevisoes = useMemo(
    () => gerarProximasRevisoes(dificuldade),
    [dificuldade],
  );

  async function executar(): Promise<boolean> {
    if (!discAtual) {
      toast.error("Selecione uma disciplina");
      return false;
    }
    if (!topico.trim()) {
      toast.error("Informe o tópico estudado");
      return false;
    }
    if (acertos > questoes) {
      toast.error("Acertos não podem ser maiores que questões");
      return false;
    }
    if (tempo < 1) {
      toast.error("Tempo deve ser ≥ 1 min");
      return false;
    }
    // Tarefa 3 — Persistência da data selecionada no banco:
    //   • inicio_em sempre recebe a data escolhida (hoje ou retroativa),
    //     preservando a hora atual do dispositivo.
    //   • Se o toggle "Contabilizar este tempo no ciclo atual?" estiver
    //     ativo, sobrescrevemos created_at com inicio_em — created_at é o
    //     campo usado por todas as agregações de ciclo/streak/horas.
    //   • Se o toggle estiver inativo, deixamos created_at = now() do
    //     servidor, e a sessão entra apenas em estatísticas/Análise.
    let inicioEm: string | null = null;
    if (modoManual && dataEstudo) {
      const agora = new Date();
      const [y, m, d] = dataEstudo.split("-").map(Number);
      const dt = new Date(y, m - 1, d, agora.getHours(), agora.getMinutes(), agora.getSeconds());
      inicioEm = dt.toISOString();
    }

    await confirmar.mutateAsync({
      disciplina_id: discAtual.id,
      topico: topico.trim(),
      metodo,
      tempo_liquido_min: tempo,
      total_questoes: questoes,
      total_acertos: acertos,
      dificuldade,
      percepcao_conhecimento: 3,
      flow_extra_seg: modoManual ? 0 : flowExtraSeg,
      srs_ativo: srs,
      inicio_em: inicioEm,
      // No modo automático (encerrar bloco), sempre afeta o ciclo.
      // No modo manual, depende do toggle.
      afetar_ciclo_atual: modoManual ? afetarCiclo : true,
    });

    // Bug-fix: o "Progresso da rodada" é derivado de ciclo.posicao_atual,
    // que só avança via mutation. Quando o registro é manual e o usuário
    // marcou "Contabilizar no ciclo atual", precisamos avançar 1 bloco
    // dessa disciplina explicitamente — caso contrário, mesmo somando
    // tempo/horas, a barra de progresso e a posição não se mexem.
    // No modo automático (encerrar bloco), o avanço já é feito pelo
    // estudar.tsx via useAvancarCiclo após o onConfirmado.
    if (modoManual && afetarCiclo) {
      try {
        await avancarPorDisc.mutateAsync({ disciplinaId: discAtual.id });
      } catch (e) {
        // Falha aqui não invalida o registro da sessão.
        // falha silenciosa — o ciclo permanece na posição atual
      }
    }

    toast.success("Sessão registrada");
    return true;
  }

  async function onConfirmar() {
    const ok = await executar();
    if (ok) onConfirmado();
  }

  async function onConfirmarComDescanso() {
    const ok = await executar();
    if (ok) (onConfirmadoComDescanso ?? onConfirmado)();
  }

  const titulo = modoManual
    ? "Registro manual de sessão"
    : `Encerrar sessão · ${discAtual?.nome ?? ""}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          <DialogDescription>
            {modoManual
              ? "Registre uma sessão estudada fora do app."
              : "Registre o que aconteceu para a IA calibrar seu próximo ciclo."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {modoManual && (
            <>
              <div>
                <Label htmlFor="disc">Disciplina</Label>
                <select
                  id="disc"
                  value={discId}
                  onChange={(e) => setDiscId(e.target.value)}
                  className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="">Selecione…</option>
                  {disciplinasDisponiveis.map((d) => (
                    <option key={d.id} value={d.id}>{d.nome}</option>
                  ))}
                </select>
              </div>

              {/* Tarefa 3 — Data do estudo (default = hoje, permite retroativo) */}
              <div>
                <Label htmlFor="data-estudo">Data do estudo</Label>
                <Input
                  id="data-estudo"
                  type="date"
                  value={dataEstudo}
                  max={hojeISO()}
                  onChange={(e) => setDataEstudo(e.target.value)}
                  className="mt-1"
                />
              </div>

              {/* Tarefa 3 — Toggle SEMPRE visível no modo manual.
                  Controla se o tempo entra no progresso do ciclo atual ou
                  apenas em estatísticas/histórico. */}
              <div className="flex items-start gap-3 rounded-md border border-border bg-muted/30 p-3">
                <Switch
                  id="afetar-ciclo"
                  checked={afetarCiclo}
                  onCheckedChange={setAfetarCiclo}
                  className="mt-0.5"
                />
                <Label htmlFor="afetar-ciclo" className="flex-1 cursor-pointer text-xs leading-snug">
                  <span className="font-medium text-foreground">
                    Contabilizar este tempo no ciclo atual?
                  </span>
                  <span className="mt-0.5 block text-muted-foreground">
                    {afetarCiclo
                      ? "O tempo somará no progresso da rodada e abaterá da meta atual."
                      : "O tempo irá apenas para estatísticas e histórico (Análise), sem afetar o progresso do ciclo."}
                  </span>
                </Label>
              </div>
            </>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="tempo">Tempo líquido (min)</Label>
              <Input
                id="tempo"
                type="number"
                min={1}
                value={tempo}
                onChange={(e) => setTempo(Math.max(0, Number(e.target.value)))}
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="metodo">Método</Label>
              <select
                id="metodo"
                value={metodo}
                onChange={(e) => setMetodo(e.target.value)}
                className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {METODOS.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <Label htmlFor="topico">Tópico estudado</Label>
            <Input
              id="topico"
              value={topico}
              onChange={(e) => setTopico(e.target.value)}
              placeholder="Ex.: Limites e continuidade"
              className="mt-1"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="q">Total de questões</Label>
              <Input
                id="q"
                type="number"
                min={0}
                value={questoes}
                onChange={(e) => setQuestoes(Math.max(0, Number(e.target.value)))}
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="a">Total de acertos</Label>
              <Input
                id="a"
                type="number"
                min={0}
                max={questoes}
                value={acertos}
                onChange={(e) => setAcertos(Math.max(0, Number(e.target.value)))}
                className="mt-1"
              />
            </div>
          </div>

          {questoes > 0 && (
            <div className="rounded-md bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
              Taxa de acerto: <span className="font-medium text-foreground">{Math.round(taxa * 100)}%</span>
            </div>
          )}

          <div>
            <Label>Grau de dificuldade</Label>
            <div className="mt-1 flex gap-1">
              {DIFICULDADES.map((d) => (
                <button
                  key={d.value}
                  type="button"
                  onClick={() => setDificuldade(d.value)}
                  className={`flex-1 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                    dificuldade === d.value
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          {zdp && (
            <div className="rounded-md border border-zdp/40 bg-zdp/10 p-3 text-zdp">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Target className="h-4 w-4" /> ZDP detectada
              </div>
              <p className="mt-1 text-xs">
                Você acertou ≥85% em conteúdo difícil. Está na sua Zona de Desenvolvimento Proximal.
              </p>
            </div>
          )}

          <div className="rounded-md border border-border p-3">
            <div className="flex items-center justify-between">
              <Label htmlFor="srs" className="cursor-pointer">
                <span className="flex items-center gap-2 text-sm font-medium">
                  <Sparkles className="h-4 w-4 text-primary" /> Agendar revisões (SRS)
                </span>
              </Label>
              <Switch id="srs" checked={srs} onCheckedChange={setSrs} />
            </div>
            {srs && (
              <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">Próximas revisões:</span>
                <ul className="mt-1 space-y-0.5">
                  {previewRevisoes.map((r) => (
                    <li key={r.ordem} className="flex justify-between">
                      <span>#{r.ordem}</span>
                      <span className="text-foreground">
                        {format(r.data, "dd 'de' MMM", { locale: ptBR })} (em {r.intervalo}d)
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* Req 2: ordem invertida — Confirmar (primary) primeiro/destaque,
            Descanso (outline) à esquerda. Em mobile empilha em coluna invertida
            mantendo o Confirmar no topo (mais alcançável pelo polegar). */}
        <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:space-x-0">
          <Button variant="ghost" onClick={() => onOpenChange(false)} className="w-full sm:w-auto">
            Cancelar
          </Button>
          {!modoManual && (
            <Button
              variant="outline"
              onClick={onConfirmarComDescanso}
              disabled={confirmar.isPending}
              className="w-full sm:w-auto"
            >
              <Coffee className="mr-2 h-4 w-4" /> Iniciar descanso
            </Button>
          )}
          <Button
            onClick={onConfirmar}
            disabled={confirmar.isPending}
            className="w-full sm:w-auto"
          >
            {modoManual ? "Salvar registro" : "Confirmar sessão"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
