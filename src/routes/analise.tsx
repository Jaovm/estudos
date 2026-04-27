import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Activity, CalendarRange, Clock, Sun, Target } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid } from "recharts";
import { useDisciplinas, useCicloAtual } from "@/hooks/useDisciplinas";
import { useSessoes, useRevisoesPendentes } from "@/hooks/useSessoes";
import { chaveDiaLocal, ehMesmoDiaLocal, formatarDDMM } from "@/lib/datasLocais";
import { InsightsIA } from "@/components/insights/InsightsIA";

export const Route = createFileRoute("/analise")({
  head: () => ({
    meta: [
      { title: "Análise — Painel de Estudos" },
      { name: "description", content: "Métricas de estudo, mapa de calor método x acerto e insights da IA." },
    ],
  }),
  component: AnalisePage,
});

type Periodo = "hoje" | "7d" | "30d" | "90d" | "tudo";

const PERIODOS: { value: Periodo; label: string }[] = [
  { value: "hoje", label: "Hoje" },
  { value: "7d", label: "7D" },
  { value: "30d", label: "30D" },
  { value: "90d", label: "90D" },
  { value: "tudo", label: "Tudo" },
];

function diasDoPeriodo(p: Periodo): number {
  if (p === "hoje") return 1;
  if (p === "7d") return 7;
  if (p === "30d") return 30;
  if (p === "90d") return 90;
  return 365;
}

// Req 1: usa o helper local — mantém os nomes para compatibilidade.
function formatarDataDDMM(d: Date) {
  return formatarDDMM(d);
}

function ehMesmoDia(a: Date, b: Date) {
  return ehMesmoDiaLocal(a, b);
}

function AnalisePage() {
  const { data: disciplinas = [] } = useDisciplinas();
  const { data: ciclo } = useCicloAtual();
  const { data: sessoes = [] } = useSessoes();
  const { data: revisoes = [] } = useRevisoesPendentes();
  

  const [periodo, setPeriodo] = useState<Periodo>("7d");

  const totalMin = sessoes.reduce((s, x) => s + (x.tempo_liquido_min ?? 0), 0);
  const horas = (totalMin / 60).toFixed(1);

  const minHoje = useMemo(() => {
    const hoje = new Date();
    return sessoes
      .filter((s) => ehMesmoDia(new Date(s.created_at), hoje))
      .reduce((acc, s) => acc + (s.tempo_liquido_min ?? 0), 0);
  }, [sessoes]);
  const horasHoje = (minHoje / 60).toFixed(1);

  const taxaMedia = useMemo(() => {
    const validos = sessoes.filter((s) => s.taxa_acerto != null);
    if (validos.length === 0) return null;
    return (validos.reduce((a, b) => a + Number(b.taxa_acerto ?? 0), 0) / validos.length) * 100;
  }, [sessoes]);

  

  // Histograma (Req M) — agrupa por dia LOCAL do dispositivo (Req 1)
  const dadosHistograma = useMemo(() => {
    const dias = diasDoPeriodo(periodo);
    // mapa chave-local → minutos acumulados
    const acumulado = new Map<string, number>();
    for (const s of sessoes) {
      const k = chaveDiaLocal(s.created_at);
      acumulado.set(k, (acumulado.get(k) ?? 0) + (s.tempo_liquido_min ?? 0));
    }
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    const buckets: { data: string; minutos: number }[] = [];
    for (let i = dias - 1; i >= 0; i--) {
      const d = new Date(hoje);
      d.setDate(hoje.getDate() - i);
      const chave = chaveDiaLocal(d);
      buckets.push({ data: formatarDDMM(d), minutos: acumulado.get(chave) ?? 0 });
    }
    return buckets;
  }, [sessoes, periodo]);

  // Constância: nº de dias do período com pelo menos 1 minuto estudado
  const diasEstudados = useMemo(
    () => dadosHistograma.filter((b) => b.minutos > 0).length,
    [dadosHistograma],
  );
  const taxaConstancia =
    dadosHistograma.length > 0
      ? Math.round((diasEstudados / dadosHistograma.length) * 100)
      : 0;

  // Métricas detalhadas por disciplina (Req L)
  const metricasPorDisc = useMemo(() => {
    return disciplinas
      .map((d) => {
        const minhas = sessoes.filter((s) => s.disciplina_id === d.id);
        const totalAcertos = minhas.reduce((a, s) => a + (s.total_acertos ?? 0), 0);
        const totalQuestoes = minhas.reduce((a, s) => a + (s.total_questoes ?? 0), 0);
        const totalMin2 = minhas.reduce((a, s) => a + (s.tempo_liquido_min ?? 0), 0);
        const validos = minhas.filter((s) => s.taxa_acerto != null);
        const taxa =
          validos.length > 0
            ? (validos.reduce((a, b) => a + Number(b.taxa_acerto ?? 0), 0) / validos.length) * 100
            : null;
        return {
          disc: d,
          sessoes: minhas.length,
          totalAcertos,
          totalQuestoes,
          horasLiq: totalMin2 / 60,
          taxa,
        };
      })
      .sort((a, b) => b.horasLiq - a.horasLiq);
  }, [disciplinas, sessoes]);

  // Mapa de calor método x acerto (precisa ≥5 sessões)
  const heatmap = useMemo(() => {
    if (sessoes.length < 5) return null;
    const grupos = new Map<string, number[]>();
    for (const s of sessoes) {
      if (s.taxa_acerto == null) continue;
      const arr = grupos.get(s.metodo) ?? [];
      arr.push(Number(s.taxa_acerto) * 100);
      grupos.set(s.metodo, arr);
    }
    const linhas = Array.from(grupos.entries()).map(([m, ts]) => ({
      metodo: m,
      media: ts.reduce((a, b) => a + b, 0) / ts.length,
      n: ts.length,
    }));
    if (linhas.length < 2) return null;
    const max = Math.max(...linhas.map((l) => l.media));
    const min = Math.min(...linhas.map((l) => l.media));
    if (max - min < 15) return null;
    return linhas.sort((a, b) => b.media - a.media);
  }, [sessoes]);

  // Progresso por disciplina — Req G: ordem da sequência da IA (dedupe)
  const progressoPorDisc = useMemo(() => {
    if (!ciclo) return [];
    const idsOrdem: string[] = [];
    const vistos = new Set<string>();
    for (const id of ciclo.sequencia) {
      if (!vistos.has(id)) {
        vistos.add(id);
        idsOrdem.push(id);
      }
    }
    return idsOrdem
      .map((id) => {
        const d = disciplinas.find((x) => x.id === id);
        if (!d) return null;
        const total = ciclo.sequencia.filter((x) => x === id).length;
        const feitos = ciclo.sequencia.slice(0, ciclo.posicao_atual).filter((x) => x === id).length;
        return { d, total, feitos, pct: total ? feitos / total : 0 };
      })
      .filter((x): x is { d: typeof disciplinas[number]; total: number; feitos: number; pct: number } => x !== null);
  }, [ciclo, disciplinas]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Análise</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Como sua mente está respondendo aos ciclos.
          </p>
        </div>

        {/* Toggle de período (Req M) */}
        <div className="inline-flex rounded-full border border-border bg-background p-1">
          {PERIODOS.map((p) => (
            <button
              key={p.value}
              onClick={() => setPeriodo(p.value)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                periodo === p.value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPIs — adicionado "Dias estudados" (Constância > Volume) */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard icon={<Sun className="h-4 w-4" />} label="Horas hoje" value={horasHoje} highlight />
        <KpiCard icon={<Clock className="h-4 w-4" />} label="Horas estudadas" value={horas} />
        <KpiCard
          icon={<CalendarRange className="h-4 w-4" />}
          label="Dias com estudo"
          value={`${diasEstudados}/${dadosHistograma.length}`}
        />
        <KpiCard
          icon={<Target className="h-4 w-4" />}
          label="Taxa média de acerto"
          value={taxaMedia != null ? `${Math.round(taxaMedia)}%` : "—"}
        />
        <KpiCard icon={<Activity className="h-4 w-4" />} label="Revisões pendentes" value={String(revisoes.length)} />
      </div>

      {/* Progresso por disciplina */}
      <section className="mt-8 rounded-xl border border-border bg-card p-5">
        <h2 className="mb-4 text-sm font-semibold">Progresso por disciplina (rodada atual)</h2>
        {progressoPorDisc.length === 0 ? (
          <p className="text-xs text-muted-foreground">Sem ciclo ativo.</p>
        ) : (
          <div className="space-y-3">
            {progressoPorDisc.map(({ d, feitos, total, pct }) => (
              <div key={d.id}>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="flex items-center gap-1.5 text-foreground">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: d.cor }} />
                    {d.nome}
                  </span>
                  <span className="text-muted-foreground">{feitos}/{total}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${pct * 100}%`, backgroundColor: d.cor }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Métricas detalhadas (Req L) */}
      <section className="mt-6 rounded-xl border border-border bg-card p-5">
        <h2 className="mb-4 text-sm font-semibold">Métricas por disciplina</h2>
        {metricasPorDisc.length === 0 ? (
          <p className="text-xs text-muted-foreground">Sem dados ainda.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border text-left text-muted-foreground">
                  <th className="pb-2 pr-3 font-medium">Disciplina</th>
                  <th className="pb-2 pr-3 text-right font-medium">Sessões</th>
                  <th className="pb-2 pr-3 text-right font-medium">Acertos / Questões</th>
                  <th className="pb-2 pr-3 text-right font-medium">Horas líquidas</th>
                  <th className="pb-2 text-right font-medium">Taxa média</th>
                </tr>
              </thead>
              <tbody>
                {metricasPorDisc.map((m) => (
                  <tr key={m.disc.id} className="border-b border-border/50 last:border-0">
                    <td className="py-2 pr-3">
                      <span className="flex items-center gap-1.5 text-foreground">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: m.disc.cor }} />
                        {m.disc.nome}
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-right text-foreground">{m.sessoes}</td>
                    <td className="py-2 pr-3 text-right text-foreground font-mono">
                      {m.totalAcertos} / {m.totalQuestoes}
                    </td>
                    <td className="py-2 pr-3 text-right text-foreground font-mono">{m.horasLiq.toFixed(1)}h</td>
                    <td className="py-2 text-right text-foreground font-mono">
                      {m.taxa != null ? `${Math.round(m.taxa)}%` : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Mapa de calor */}
      <section className="mt-6 rounded-xl border border-border bg-card p-5">
        <h2 className="mb-1 text-sm font-semibold">Mapa de calor — Método × Acerto</h2>
        <p className="mb-4 text-xs text-muted-foreground">
          Ativa após 5 sessões com diferença ≥15pp entre métodos.
        </p>
        {!heatmap ? (
          <p className="text-xs text-muted-foreground">
            {sessoes.length < 5
              ? `Faltam ${5 - sessoes.length} sessões para ativar.`
              : "Ainda sem diferença significativa entre métodos."}
          </p>
        ) : (
          <div className="space-y-2">
            {heatmap.map((row) => {
              const intensidade = Math.min(1, row.media / 100);
              return (
                <div key={row.metodo} className="flex items-center gap-3">
                  <div className="w-32 text-xs text-foreground">{row.metodo}</div>
                  <div className="flex-1">
                    <div
                      className="h-6 rounded-md"
                      style={{
                        background: `linear-gradient(90deg, color-mix(in oklch, var(--color-primary) ${Math.round(intensidade * 70)}%, transparent), color-mix(in oklch, var(--color-primary) ${Math.round(intensidade * 95)}%, transparent))`,
                        width: `${row.media}%`,
                      }}
                    />
                  </div>
                  <div className="w-20 text-right text-xs font-mono text-foreground">
                    {Math.round(row.media)}% <span className="text-muted-foreground">·{row.n}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Insights da IA — humanizados (subir/descer 1 nível por ciclo) */}
      <div className="mt-6">
        <InsightsIA />
      </div>

      {/* Histograma — foco em Constância (frequência > volume) */}
      <section className="mt-6 rounded-xl border border-border bg-card p-5">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <CalendarRange className="h-4 w-4 text-primary" /> Constância de estudo
          </h2>
          <span className="text-xs text-muted-foreground">
            Constância:{" "}
            <span
              className={`font-mono font-medium ${
                taxaConstancia >= 70
                  ? "text-success"
                  : taxaConstancia >= 40
                  ? "text-foreground"
                  : "text-warning"
              }`}
            >
              {taxaConstancia}%
            </span>{" "}
            ({diasEstudados}/{dadosHistograma.length} dias)
          </span>
        </div>
        <p className="mb-4 text-xs text-muted-foreground">
          Frequência importa mais que volume — 1h por 7 dias supera 7h em 1 dia.
        </p>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dadosHistograma} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="data"
                stroke="var(--color-muted-foreground)"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                interval={periodo === "tudo" || periodo === "90d" ? Math.floor(dadosHistograma.length / 10) : "preserveStartEnd"}
              />
              <YAxis
                stroke="var(--color-muted-foreground)"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                width={36}
              />
              <Tooltip
                cursor={{ fill: "var(--color-muted)", opacity: 0.4 }}
                contentStyle={{
                  backgroundColor: "var(--color-card)",
                  border: "1px solid var(--color-border)",
                  borderRadius: "8px",
                  fontSize: "12px",
                }}
                formatter={(v: number) => [`${v} min`, "Estudo"]}
              />
              <Bar dataKey="minutos" fill="var(--color-primary)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}

function KpiCard({
  icon,
  label,
  value,
  highlight = false,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border p-4 ${
        highlight ? "border-primary/40 bg-primary/5" : "border-border bg-card"
      }`}
    >
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span className="text-primary">{icon}</span>
        {label}
      </div>
      <div className="mt-2 text-2xl font-semibold tracking-tight">{value}</div>
    </div>
  );
}
