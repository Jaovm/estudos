import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { Calendar, CheckCircle2, Clock, RefreshCw, AlarmClock } from "lucide-react";
import { useDisciplinas } from "@/hooks/useDisciplinas";
import { useRevisoesTodas, useAtualizarRevisao } from "@/hooks/useSessoes";
import { toast } from "sonner";

export const Route = createFileRoute("/revisoes")({
  head: () => ({
    meta: [
      { title: "Revisões — Painel de Estudos" },
      {
        name: "description",
        content:
          "Suas revisões espaçadas (SRS) — atrasadas, de hoje e próximas, com base no algoritmo SM-2 modulado.",
      },
    ],
  }),
  component: RevisoesPage,
});

type Categoria = "atrasada" | "hoje" | "futura" | "feita";

function categorizar(dataISO: string, status: string, hojeISO: string): Categoria {
  if (status === "feita") return "feita";
  if (dataISO < hojeISO) return "atrasada";
  if (dataISO === hojeISO) return "hoje";
  return "futura";
}

function formatarData(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", weekday: "short" });
}

function diasEntre(aISO: string, bISO: string): number {
  const a = new Date(aISO + "T00:00:00");
  const b = new Date(bISO + "T00:00:00");
  return Math.round((a.getTime() - b.getTime()) / 86400000);
}

function RevisoesPage() {
  const { data: disciplinas = [] } = useDisciplinas();
  const { data: revisoes = [] } = useRevisoesTodas();
  const atualizar = useAtualizarRevisao();

  const hojeISO = new Date().toISOString().slice(0, 10);
  const discMap = useMemo(
    () => new Map(disciplinas.map((d) => [d.id, d])),
    [disciplinas],
  );

  const grupos = useMemo(() => {
    const g = { atrasada: [] as typeof revisoes, hoje: [] as typeof revisoes, futura: [] as typeof revisoes };
    for (const r of revisoes) {
      const cat = categorizar(r.data_agendada, r.status, hojeISO);
      if (cat === "feita") continue;
      g[cat].push(r);
    }
    g.atrasada.sort((a, b) => a.data_agendada.localeCompare(b.data_agendada));
    g.hoje.sort((a, b) => a.ordem - b.ordem);
    g.futura.sort((a, b) => a.data_agendada.localeCompare(b.data_agendada));
    return g;
  }, [revisoes, hojeISO]);

  const totalPendentes = grupos.atrasada.length + grupos.hoje.length;

  async function marcarFeita(id: string) {
    await atualizar.mutateAsync({ id, status: "feita" });
    toast.success("Revisão concluída ✓");
  }

  async function adiarUmDia(id: string, dataAtual: string) {
    const base = dataAtual < hojeISO ? hojeISO : dataAtual;
    const dt = new Date(base + "T00:00:00");
    dt.setDate(dt.getDate() + 1);
    const nova = dt.toISOString().slice(0, 10);
    await atualizar.mutateAsync({ id, status: "pendente", novaData: nova });
    toast("Revisão adiada para amanhã");
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Revisões</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Repetição espaçada (SM-2) — revisar no momento certo evita o esquecimento.
          </p>
        </div>
        <div className="rounded-full border border-border bg-card px-4 py-1.5 text-xs">
          <span className="font-mono text-foreground">{totalPendentes}</span>{" "}
          <span className="text-muted-foreground">pendentes hoje</span>
        </div>
      </div>

      <Secao
        titulo="Atrasadas"
        cor="text-destructive"
        icone={<AlarmClock className="h-4 w-4" />}
        vazia="Nenhuma revisão atrasada — em dia! 🎯"
      >
        {grupos.atrasada.map((r) => {
          const d = discMap.get(r.disciplina_id);
          const atraso = Math.abs(diasEntre(r.data_agendada, hojeISO));
          return (
            <RevisaoLinha
              key={r.id}
              cor={d?.cor ?? "#94a3b8"}
              disciplina={d?.nome ?? "—"}
              topico={r.topico}
              dataLabel={`${atraso}d atrás · ${formatarData(r.data_agendada)}`}
              ordem={r.ordem}
              destaque="destructive"
              onFeita={() => marcarFeita(r.id)}
              onAdiar={() => adiarUmDia(r.id, r.data_agendada)}
            />
          );
        })}
      </Secao>

      <Secao
        titulo="Hoje"
        cor="text-primary"
        icone={<Clock className="h-4 w-4" />}
        vazia="Nenhuma revisão programada para hoje."
      >
        {grupos.hoje.map((r) => {
          const d = discMap.get(r.disciplina_id);
          return (
            <RevisaoLinha
              key={r.id}
              cor={d?.cor ?? "#94a3b8"}
              disciplina={d?.nome ?? "—"}
              topico={r.topico}
              dataLabel={`Hoje · ${formatarData(r.data_agendada)}`}
              ordem={r.ordem}
              destaque="primary"
              onFeita={() => marcarFeita(r.id)}
              onAdiar={() => adiarUmDia(r.id, r.data_agendada)}
            />
          );
        })}
      </Secao>

      <Secao
        titulo="Próximas"
        cor="text-muted-foreground"
        icone={<Calendar className="h-4 w-4" />}
        vazia="Nenhuma revisão futura agendada."
      >
        {grupos.futura.slice(0, 30).map((r) => {
          const d = discMap.get(r.disciplina_id);
          const em = diasEntre(r.data_agendada, hojeISO);
          return (
            <RevisaoLinha
              key={r.id}
              cor={d?.cor ?? "#94a3b8"}
              disciplina={d?.nome ?? "—"}
              topico={r.topico}
              dataLabel={`em ${em}d · ${formatarData(r.data_agendada)}`}
              ordem={r.ordem}
              destaque="muted"
              onFeita={() => marcarFeita(r.id)}
            />
          );
        })}
      </Secao>
    </div>
  );
}

function Secao({
  titulo,
  cor,
  icone,
  vazia,
  children,
}: {
  titulo: string;
  cor: string;
  icone: React.ReactNode;
  vazia: string;
  children: React.ReactNode;
}) {
  const arr = Array.isArray(children) ? children : [children];
  const temConteudo = arr.some(Boolean) && arr.length > 0 && (children as React.ReactNode[]).length > 0;
  return (
    <section className="mt-6 rounded-xl border border-border bg-card p-5">
      <h2 className={`mb-3 flex items-center gap-2 text-sm font-semibold ${cor}`}>
        {icone}
        {titulo}
      </h2>
      {!temConteudo ? (
        <p className="text-xs text-muted-foreground">{vazia}</p>
      ) : (
        <ul className="divide-y divide-border">{children}</ul>
      )}
    </section>
  );
}

function RevisaoLinha({
  cor,
  disciplina,
  topico,
  dataLabel,
  ordem,
  destaque,
  onFeita,
  onAdiar,
}: {
  cor: string;
  disciplina: string;
  topico: string;
  dataLabel: string;
  ordem: number;
  destaque: "destructive" | "primary" | "muted";
  onFeita: () => void;
  onAdiar?: () => void;
}) {
  const badgeCls =
    destaque === "destructive"
      ? "bg-destructive/10 text-destructive"
      : destaque === "primary"
        ? "bg-primary/10 text-primary"
        : "bg-muted text-muted-foreground";
  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: cor }} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium text-foreground">{topico}</div>
        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>{disciplina}</span>
          <span>·</span>
          <span className={`rounded-full px-2 py-0.5 font-mono ${badgeCls}`}>{dataLabel}</span>
          <span>·</span>
          <span>revisão #{ordem}</span>
        </div>
      </div>
      <div className="flex items-center gap-1.5">
        {onAdiar && (
          <button
            onClick={onAdiar}
            className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            <RefreshCw className="h-3 w-3" /> Adiar 1d
          </button>
        )}
        <button
          onClick={onFeita}
          className="inline-flex items-center gap-1 rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <CheckCircle2 className="h-3 w-3" /> Feita
        </button>
      </div>
    </li>
  );
}
