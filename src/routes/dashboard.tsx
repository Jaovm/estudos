import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import {
  Activity,
  Calendar,
  Clock,
  Flame,
  Play,
  Target,
  TrendingUp,
  Zap,
  BookOpen,
} from "lucide-react";
import { useDisciplinas, useCicloAtual } from "@/hooks/useDisciplinas";
import {
  useSessoes,
  useRevisoesPendentes,
  useRevisoesTodas,
} from "@/hooks/useSessoes";
import { chaveDiaLocal, diasEntreHojeLocal } from "@/lib/datasLocais";
import { WidgetAgenda } from "@/components/dashboard/WidgetAgenda";

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — Painel de Estudos" },
      {
        name: "description",
        content:
          "Visão consolidada do seu estudo: bloco atual, revisões de hoje, métricas e insights da IA.",
      },
    ],
  }),
  component: DashboardPage,
});

function diasEntreHoje(iso: string): number {
  return diasEntreHojeLocal(iso);
}

function DashboardPage() {
  const { data: disciplinas = [] } = useDisciplinas();
  const { data: ciclo } = useCicloAtual();
  const { data: sessoes = [] } = useSessoes();
  const { data: revisoesHoje = [] } = useRevisoesPendentes();
  const { data: revisoesTodas = [] } = useRevisoesTodas();

  const discMap = useMemo(
    () => new Map(disciplinas.map((d) => [d.id, d])),
    [disciplinas],
  );

  const totalMin = sessoes.reduce((s, x) => s + (x.tempo_liquido_min ?? 0), 0);
  const horas = (totalMin / 60).toFixed(1);

  const taxaMedia = useMemo(() => {
    const validos = sessoes.filter((s) => s.taxa_acerto != null);
    if (validos.length === 0) return null;
    return (
      (validos.reduce((a, b) => a + Number(b.taxa_acerto ?? 0), 0) /
        validos.length) *
      100
    );
  }, [sessoes]);

  const { sessoesHoje, streak } = useMemo(() => {
    const datasSet = new Set(sessoes.map((s) => chaveDiaLocal(s.created_at)));
    const hojeKey = chaveDiaLocal(new Date());
    const sHoje = sessoes.filter(
      (s) => chaveDiaLocal(s.created_at) === hojeKey,
    ).length;
    let st = 0;
    const cursor = new Date();
    while (datasSet.has(chaveDiaLocal(cursor))) {
      st++;
      cursor.setDate(cursor.getDate() - 1);
    }
    return { sessoesHoje: sHoje, streak: st };
  }, [sessoes]);

  const proxBloco = useMemo(() => {
    if (!ciclo || ciclo.sequencia.length === 0) return null;
    const id = ciclo.sequencia[ciclo.posicao_atual];
    const d = discMap.get(id);
    return d
      ? { d, posicao: ciclo.posicao_atual + 1, total: ciclo.sequencia.length }
      : null;
  }, [ciclo, discMap]);

  const progressoCiclo = useMemo(() => {
    if (!ciclo || ciclo.sequencia.length === 0) return 0;
    return Math.round((ciclo.posicao_atual / ciclo.sequencia.length) * 100);
  }, [ciclo]);

  const proximasRevisoes = useMemo(() => {
    const hojeKey = chaveDiaLocal(new Date());
    return revisoesTodas
      .filter((r) => r.status === "pendente" && r.data_agendada > hojeKey)
      .slice(0, 5);
  }, [revisoesTodas]);

  const ultimasSessoes = sessoes.slice(0, 5);

  const previsaoCiclo = useMemo(() => {
    if (!ciclo) return null;
    const blocosRestantes = ciclo.sequencia.length - ciclo.posicao_atual;
    if (blocosRestantes <= 0) return null;
    const minutosRestantes = blocosRestantes * 25;
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    const limiteISO = new Date(hoje);
    limiteISO.setDate(hoje.getDate() - 6);
    const porDia = new Map<string, number>();
    for (const s of sessoes) {
      const dt = new Date(s.created_at);
      if (dt < limiteISO) continue;
      const k = chaveDiaLocal(dt);
      porDia.set(k, (porDia.get(k) ?? 0) + (s.tempo_liquido_min ?? 0));
    }
    const totais = Array.from(porDia.values());
    if (totais.length === 0) return null;
    const mediaMinDia = totais.reduce((a, b) => a + b, 0) / 7;
    if (mediaMinDia < 1) return null;
    const dias = Math.ceil(minutosRestantes / mediaMinDia);
    const dataPrevista = new Date(hoje);
    dataPrevista.setDate(hoje.getDate() + dias);
    const dd = String(dataPrevista.getDate()).padStart(2, "0");
    const mm = String(dataPrevista.getMonth() + 1).padStart(2, "0");
    return {
      dias,
      dataFormatada: `${dd}/${mm}`,
      mediaMinDia: Math.round(mediaMinDia),
      blocosRestantes,
    };
  }, [ciclo, sessoes]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-4 lg:py-6">

      {/* ═══ HEADER DINÂMICO: Streak + Progresso do Ciclo ═══ */}
      <div className="mb-5 rounded-xl border border-border bg-card p-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight lg:text-2xl">
              Dashboard
            </h1>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Tudo o que importa hoje, em um só lugar.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div
              className="flex items-center gap-2 rounded-full border border-orange-500/30 bg-orange-500/10 px-3 py-1.5"
              title="Dias seguidos de estudo"
            >
              <Flame className="h-4 w-4 text-orange-500" />
              <span className="text-sm font-bold text-foreground">{streak}</span>
              <span className="text-[11px] uppercase tracking-wide text-muted-foreground">
                dias
              </span>
            </div>

            <div
              className="flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1.5"
              title="Sessões realizadas hoje"
            >
              <BookOpen className="h-4 w-4 text-primary" />
              <span className="text-sm font-bold text-foreground">{sessoesHoje}</span>
              <span className="text-[11px] uppercase tracking-wide text-muted-foreground">
                hoje
              </span>
            </div>
          </div>
        </div>

        {ciclo && (
          <div className="mt-3">
            <div className="mb-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
              <span className="font-medium uppercase tracking-wide">
                Progresso do Ciclo — Rodada {ciclo.rodada}
              </span>
              <span className="font-mono">
                {proxBloco?.posicao ?? ciclo.posicao_atual}/
                {ciclo.sequencia.length} blocos
                &nbsp;·&nbsp;
                <span className="font-semibold text-primary">{progressoCiclo}%</span>
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all duration-700 ease-out"
                style={{ width: `${progressoCiclo}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* ═══ BENTO GRID: Ação (esq) + Planejamento (dir) ═══ */}
      <div className="grid gap-4 lg:grid-cols-5">

        {/* Coluna Esquerda — Ação Imediata */}
        <div className="space-y-4 lg:col-span-3">

          {/* Próximo bloco */}
          <section className="rounded-xl border border-border bg-card p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Próximo bloco</h2>
              {ciclo && (
                <span className="text-xs text-muted-foreground">
                  Rodada {ciclo.rodada} · bloco {proxBloco?.posicao ?? "—"}/
                  {proxBloco?.total ?? "—"}
                </span>
              )}
            </div>

            {!proxBloco ? (
              <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                Nenhum ciclo ativo. Cadastre disciplinas e inicie um ciclo.
              </div>
            ) : (
              <div
                className="rounded-lg p-5"
                style={{
                  background: `linear-gradient(135deg, color-mix(in oklch, ${proxBloco.d.cor} 22%, transparent), color-mix(in oklch, ${proxBloco.d.cor} 8%, transparent))`,
                }}
              >
                <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: proxBloco.d.cor }}
                  />
                  Agora
                </div>
                <div className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
                  {proxBloco.d.nome}
                </div>
                {proxBloco.d.ultimo_topico && (
                  <div className="mt-1 text-xs text-muted-foreground">
                    Último tópico: {proxBloco.d.ultimo_topico}
                  </div>
                )}
                <Link
                  to="/estudar"
                  className="mt-4 inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Play className="h-4 w-4" /> Iniciar sessão
                </Link>
              </div>
            )}
          </section>

          {/* Revisões de hoje */}
          <section className="rounded-xl border border-border bg-card p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <Calendar className="h-4 w-4 text-primary" /> Revisões de hoje
                {revisoesHoje.length > 0 && (
                  <span className="ml-0.5 rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-mono text-primary">
                    {revisoesHoje.length}
                  </span>
                )}
              </h2>
              <Link to="/revisoes" className="text-xs text-primary hover:underline">
                Ver tudo
              </Link>
            </div>
            {revisoesHoje.length === 0 ? (
              <p className="rounded-md border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground">
                Nenhuma revisão pendente. Em dia! 🎯
              </p>
            ) : (
              <ul className="space-y-1.5">
                {revisoesHoje.slice(0, 6).map((r) => {
                  const d = discMap.get(r.disciplina_id);
                  const dias = diasEntreHoje(r.data_agendada);
                  const atrasada = dias < 0;
                  return (
                    <li
                      key={r.id}
                      className="flex items-center gap-2 rounded-md border border-border p-2"
                    >
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: d?.cor ?? "#94a3b8" }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-medium text-foreground">
                          {r.topico}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {d?.nome ?? "—"}
                        </div>
                      </div>
                      {atrasada && (
                        <span className="rounded-full bg-destructive/10 px-1.5 py-0.5 text-[10px] font-mono text-destructive">
                          {Math.abs(dias)}d atraso
                        </span>
                      )}
                    </li>
                  );
                })}
                {revisoesHoje.length > 6 && (
                  <li className="pt-1 text-center text-[11px] text-muted-foreground">
                    + {revisoesHoje.length - 6} outras
                  </li>
                )}
              </ul>
            )}
          </section>

          {/* KPIs */}
          <div className="grid grid-cols-3 gap-3">
            <Kpi
              icon={<Clock className="h-4 w-4" />}
              label="Horas estudadas"
              value={horas}
            />
            <Kpi
              icon={<Target className="h-4 w-4" />}
              label="Taxa de acerto"
              value={taxaMedia != null ? `${Math.round(taxaMedia)}%` : "—"}
            />
            <Kpi
              icon={<Activity className="h-4 w-4" />}
              label="Sessões hoje"
              value={String(sessoesHoje)}
            />
          </div>
        </div>

        {/* Coluna Direita — Planejamento */}
        <div className="lg:col-span-2">
          <WidgetAgenda />
        </div>
      </div>

      {/* ═══ Seções secundárias (abaixo da dobra) ═══ */}

      {previsaoCiclo && (
        <section className="mt-4 rounded-xl border border-primary/30 bg-primary/5 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/15 text-primary">
                <TrendingUp className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-foreground">
                  Previsão de conclusão da rodada
                </h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Neste ritmo, você concluirá esta rodada em{" "}
                  <span className="font-semibold text-foreground">
                    {previsaoCiclo.dias}{" "}
                    {previsaoCiclo.dias === 1 ? "dia" : "dias"}
                  </span>
                  .{" "}
                  <span className="text-xs">
                    (Previsão:{" "}
                    <span className="font-mono text-foreground">
                      {previsaoCiclo.dataFormatada}
                    </span>
                    )
                  </span>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-4 text-xs text-muted-foreground sm:text-right">
              <div>
                <div className="font-mono text-base font-semibold text-foreground">
                  {previsaoCiclo.mediaMinDia}min
                </div>
                <div>média/dia (7d)</div>
              </div>
              <div>
                <div className="font-mono text-base font-semibold text-foreground">
                  {previsaoCiclo.blocosRestantes}
                </div>
                <div>blocos restantes</div>
              </div>
            </div>
          </div>
        </section>
      )}

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <section className="rounded-xl border border-border bg-card p-4">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
            <Zap className="h-4 w-4 text-primary" /> Últimas sessões
          </h2>
          {ultimasSessoes.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Nenhuma sessão registrada ainda.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {ultimasSessoes.map((s) => {
                const d = discMap.get(s.disciplina_id);
                const taxa =
                  s.taxa_acerto != null
                    ? Math.round(Number(s.taxa_acerto) * 100)
                    : null;
                return (
                  <li
                    key={s.id}
                    className="flex items-center gap-2 rounded-md border border-border p-2"
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: d?.cor ?? "#94a3b8" }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-medium text-foreground">
                        {s.topico}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {d?.nome ?? "—"} · {s.metodo} · {s.tempo_liquido_min}min
                      </div>
                    </div>
                    {taxa != null && (
                      <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-mono text-primary">
                        {taxa}%
                      </span>
                    )}
                    {s.zdp_detectada && (
                      <span className="rounded-full bg-zdp/15 px-1.5 py-0.5 text-[10px] text-zdp">
                        ZDP
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-border bg-card p-4">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
            <Calendar className="h-4 w-4 text-primary" /> Próximas revisões
          </h2>
          {proximasRevisoes.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Nada agendado para os próximos dias.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {proximasRevisoes.map((r) => {
                const d = discMap.get(r.disciplina_id);
                const em = diasEntreHoje(r.data_agendada);
                return (
                  <li
                    key={r.id}
                    className="flex items-center gap-2 rounded-md border border-border p-2"
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: d?.cor ?? "#94a3b8" }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-medium text-foreground">
                        {r.topico}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {d?.nome ?? "—"}
                      </div>
                    </div>
                    <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground">
                      em {em}d
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function Kpi({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-3 lg:p-4">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <span className="shrink-0 text-primary">{icon}</span>
        <span className="truncate">{label}</span>
      </div>
      <div className="mt-2 text-xl font-semibold tracking-tight lg:text-2xl">
        {value}
      </div>
    </div>
  );
}
