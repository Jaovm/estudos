import { useMemo, useState } from "react";
import { format, isSameDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import { CalendarDays, Pin, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Calendar } from "@/components/ui/calendar";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import {
  useCriarNotaFixa,
  useCriarTarefa,
  useExcluirNotaFixa,
  useExcluirTarefa,
  useNotasFixas,
  useTarefasAgenda,
  useToggleTarefa,
  type CorNota,
} from "@/hooks/useAgenda";

/**
 * Widget de Agenda do Dashboard:
 *  1. Mural de Notas Fixas (post-its permanentes — aparecem primeiro)
 *  2. Calendário interativo (clique no dia → filtra tarefas)
 *  3. Tarefas do dia selecionado
 */

const isoDay = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
};

const CORES_POSTIT: Record<CorNota, string> = {
  amarelo:
    "bg-[color-mix(in_oklch,#fde68a_45%,var(--card))] border-[color-mix(in_oklch,#f59e0b_25%,var(--border))]",
  rosa: "bg-[color-mix(in_oklch,#fbcfe8_45%,var(--card))] border-[color-mix(in_oklch,#ec4899_25%,var(--border))]",
  azul: "bg-[color-mix(in_oklch,#bfdbfe_45%,var(--card))] border-[color-mix(in_oklch,#3b82f6_25%,var(--border))]",
  verde:
    "bg-[color-mix(in_oklch,#bbf7d0_45%,var(--card))] border-[color-mix(in_oklch,#10b981_25%,var(--border))]",
};

export function WidgetAgenda() {
  const [dataSel, setDataSel] = useState<Date>(() => new Date());
  const [novaTarefa, setNovaTarefa] = useState("");
  const [novaNota, setNovaNota] = useState("");
  const [corNota, setCorNota] = useState<CorNota>("amarelo");

  const { data: notas = [] } = useNotasFixas();
  const { data: tarefas = [] } = useTarefasAgenda();
  const criarNota = useCriarNotaFixa();
  const excluirNota = useExcluirNotaFixa();
  const criarTarefa = useCriarTarefa();
  const excluirTarefa = useExcluirTarefa();
  const toggleTarefa = useToggleTarefa();

  const diasComTarefas = useMemo(() => {
    return tarefas.map((t) => {
      const [y, m, d] = t.data_agenda.split("-").map(Number);
      return new Date(y, m - 1, d);
    });
  }, [tarefas]);

  const tarefasDoDia = useMemo(() => {
    const k = isoDay(dataSel);
    return tarefas.filter((t) => t.data_agenda === k);
  }, [tarefas, dataSel]);

  async function adicionarTarefa() {
    const txt = novaTarefa.trim();
    if (!txt) return;
    await criarTarefa.mutateAsync({ data_agenda: isoDay(dataSel), conteudo: txt });
    setNovaTarefa("");
    toast.success("Tarefa adicionada");
  }

  async function adicionarNota() {
    const txt = novaNota.trim();
    if (!txt) return;
    await criarNota.mutateAsync({ conteudo: txt, cor: corNota });
    setNovaNota("");
    toast.success("Nota fixada");
  }

  return (
    <section className="rounded-xl border border-border bg-card p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <CalendarDays className="h-4 w-4 text-primary" /> Agenda &amp; Notas
        </h2>
        <span className="text-[11px] text-muted-foreground">
          {format(dataSel, "EEE, d MMM", { locale: ptBR })}
        </span>
      </div>

      <div className="space-y-4">

        {/* ① MURAL DE NOTAS FIXAS — aparece primeiro */}
        <div>
          <h3 className="mb-2 flex items-center gap-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            <Pin className="h-3 w-3" /> Mural de notas
          </h3>

          <div className="mb-2 space-y-1.5">
            <Input
              value={novaNota}
              onChange={(e) => setNovaNota(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  adicionarNota();
                }
              }}
              placeholder="Anotação rápida…"
              className="h-8 text-xs"
            />
            <div className="flex items-center justify-between gap-2">
              <div className="flex gap-1">
                {(Object.keys(CORES_POSTIT) as CorNota[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCorNota(c)}
                    className={cn(
                      "h-5 w-5 rounded-full border-2 transition-transform",
                      CORES_POSTIT[c],
                      corNota === c
                        ? "scale-110 border-foreground"
                        : "border-transparent",
                    )}
                    aria-label={`Cor ${c}`}
                  />
                ))}
              </div>
              <Button
                size="sm"
                onClick={adicionarNota}
                disabled={criarNota.isPending || !novaNota.trim()}
                className="h-8 px-2 text-xs"
              >
                <Plus className="mr-1 h-3.5 w-3.5" /> Fixar
              </Button>
            </div>
          </div>

          {notas.length === 0 ? (
            <p className="rounded-md border border-dashed border-border px-3 py-3 text-center text-[11px] text-muted-foreground">
              Nenhuma nota fixada.
            </p>
          ) : (
            <div className="grid max-h-44 grid-cols-1 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {notas.map((n) => (
                <div
                  key={n.id}
                  className={cn(
                    "group relative rounded-md border p-2 text-xs shadow-sm transition-shadow hover:shadow",
                    CORES_POSTIT[n.cor],
                  )}
                >
                  <p className="whitespace-pre-wrap break-words pr-5 text-foreground">
                    {n.conteudo}
                  </p>
                  <button
                    onClick={() => excluirNota.mutate(n.id)}
                    className="absolute right-1 top-1 rounded p-0.5 text-muted-foreground/70 opacity-60 transition-opacity hover:bg-destructive/10 hover:text-destructive hover:opacity-100"
                    aria-label="Excluir nota"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                  <div className="mt-1 text-[9px] uppercase tracking-wide text-muted-foreground">
                    {format(new Date(n.created_at), "d MMM", { locale: ptBR })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Divisor */}
        <div className="border-t border-border" />

        {/* ② CALENDÁRIO INTERATIVO */}
        <div>
          <h3 className="mb-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Calendário
          </h3>
          <div className="rounded-lg border border-border bg-background p-1">
            <Calendar
              mode="single"
              selected={dataSel}
              onSelect={(d) => d && setDataSel(d)}
              locale={ptBR}
              modifiers={{ comTarefa: diasComTarefas }}
              modifiersClassNames={{
                comTarefa:
                  "relative after:absolute after:bottom-1 after:left-1/2 after:-translate-x-1/2 after:h-1 after:w-1 after:rounded-full after:bg-primary",
              }}
              className={cn("pointer-events-auto p-1 [&_table]:w-full")}
            />
          </div>
        </div>

        {/* ③ TAREFAS DO DIA SELECIONADO */}
        <div>
          <h3 className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Tarefas do dia
          </h3>

          <div className="mb-2 flex gap-1.5">
            <Input
              value={novaTarefa}
              onChange={(e) => setNovaTarefa(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  adicionarTarefa();
                }
              }}
              placeholder="Nova tarefa…"
              className="h-8 text-xs"
            />
            <Button
              size="sm"
              onClick={adicionarTarefa}
              disabled={criarTarefa.isPending || !novaTarefa.trim()}
              className="h-8 shrink-0 px-2"
            >
              <Plus className="h-3.5 w-3.5" />
            </Button>
          </div>

          {tarefasDoDia.length === 0 ? (
            <p className="rounded-md border border-dashed border-border px-3 py-3 text-center text-[11px] text-muted-foreground">
              Sem tarefas para este dia.
            </p>
          ) : (
            <ul className="max-h-32 space-y-1 overflow-y-auto pr-1">
              {tarefasDoDia.map((t) => (
                <li
                  key={t.id}
                  className="group flex items-center gap-2 rounded-md border border-border bg-background px-2 py-1.5"
                >
                  <Checkbox
                    checked={t.concluida}
                    onCheckedChange={(v) =>
                      toggleTarefa.mutate({ id: t.id, concluida: !!v })
                    }
                    aria-label="Concluir tarefa"
                  />
                  <span
                    className={cn(
                      "flex-1 text-xs text-foreground",
                      t.concluida && "text-muted-foreground line-through",
                    )}
                  >
                    {t.conteudo}
                  </span>
                  <button
                    onClick={() => excluirTarefa.mutate(t.id)}
                    className="rounded p-0.5 text-muted-foreground transition-opacity hover:bg-destructive/10 hover:text-destructive sm:opacity-0 sm:group-hover:opacity-100"
                    aria-label="Excluir tarefa"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

export const _isSameDay = isSameDay;
