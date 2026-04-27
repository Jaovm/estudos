// Algoritmos cognitivos do Painel de Estudos

export type NivelConhecimento = "nenhum" | "baixo" | "medio" | "bom" | "alto";
export type TipoCognitivo = "exatas" | "humanas" | "hibrida";
export type Dificuldade = "facil" | "medio" | "dificil";

/**
 * Mastery Learning — calibra peso inicial conforme nível de conhecimento.
 * Nenhum/Baixo conhecimento → mais peso (precisa estudar mais).
 */
export function calibrarPesoInicial(nivel: NivelConhecimento): number {
  const map: Record<NivelConhecimento, number> = {
    nenhum: 2.0,
    baixo: 1.6,
    medio: 1.2,
    bom: 0.9,
    alto: 0.7,
  };
  return map[nivel];
}

/**
 * Interleaving — Algoritmo de **Stride Scheduling** (Escalonamento por Passo
 * Proporcional). Resolve definitivamente o "Tail Clustering" causado por
 * Round-Robin: matérias com mais blocos NÃO se acumulam no fim do ciclo.
 *
 * Garantia matemática: cada disciplina é agendada ao longo de TODO o ciclo
 * com espaçamento proporcional ao seu próprio "stride" (N / blocos_da_disc).
 * Se uma disciplina tem 1/3 dos blocos, ela aparece a cada ~3 posições — do
 * início ao fim, sem agrupar caudas.
 *
 * Pipeline:
 *  1. Demanda: nº de blocos por disciplina = round(peso_atual × 2), mín 1.
 *  2. N total = soma dos blocos.
 *  3. Inicialização: cada disciplina recebe { blocos_restantes, passo, valor_atual }.
 *     - passo  = N / blocos_necessarios            (intervalo ideal entre seus blocos)
 *     - valor_atual = passo / 2                    (offset central → não amontoa em 0)
 *  4. Loop N vezes:
 *     a) escolhe a disciplina com MENOR valor_atual e blocos_restantes > 0;
 *     b) anti-fadiga: se há empate (margem de tolerância) e a disciplina
 *        candidata tem a MESMA categoria cognitiva da anterior agendada,
 *        prefere outra para forçar intercalação de tipos cognitivos;
 *     c) anexa ao resultado, decrementa blocos_restantes, soma passo ao
 *        valor_atual.
 */
export interface DisciplinaSeq {
  id: string;
  nome: string;
  tipo_cognitivo: TipoCognitivo;
  peso_atual: number;
  taxa_acerto_geral?: number | null;
}

export function gerarSequenciaIntercalada(disciplinas: DisciplinaSeq[]): string[] {
  if (disciplinas.length === 0) return [];
  if (disciplinas.length === 1) return [disciplinas[0].id];

  // ── 1. Demanda por disciplina (proporcional ao peso)
  type Slot = {
    id: string;
    tipo: TipoCognitivo;
    blocos_restantes: number;
    passo: number;
    valor_atual: number;
  };

  const slots: Slot[] = disciplinas.map((d) => {
    const blocos = Math.max(1, Math.round(d.peso_atual * 2));
    return {
      id: d.id,
      tipo: d.tipo_cognitivo,
      blocos_restantes: blocos,
      passo: 0, // calculado abaixo (precisa de N)
      valor_atual: 0,
    };
  });

  // ── 2. N total
  const N = slots.reduce((s, x) => s + x.blocos_restantes, 0);

  // ── 3. Inicializa stride e offset centralizado
  for (const s of slots) {
    s.passo = N / s.blocos_restantes;
    s.valor_atual = s.passo / 2; // offset = passo/2 → distribuição centralizada
  }

  // Tolerância para considerar dois valor_atual "empatados" (anti-fadiga)
  // Usa fração do menor passo, garantindo que só age em quase-empates reais.
  const TOL = Math.min(...slots.map((s) => s.passo)) * 0.25;

  const resultado: string[] = [];

  // ── 4. Loop principal — N iterações
  for (let i = 0; i < N; i++) {
    // Filtra apenas com blocos restantes
    const candidatos = slots.filter((s) => s.blocos_restantes > 0);
    if (candidatos.length === 0) break;

    // Ordena por valor_atual ascendente (menor passa primeiro)
    candidatos.sort((a, b) => a.valor_atual - b.valor_atual);

    let escolhido = candidatos[0];

    // ── Critério de Desempate (Anti-Fadiga Cognitiva)
    // Se há outros candidatos cujo valor_atual está dentro da tolerância
    // E o primeiro tem a MESMA categoria cognitiva da última agendada,
    // troca por um candidato de categoria diferente.
    const ultimaCat = resultado.length > 0
      ? slots.find((s) => s.id === resultado[resultado.length - 1])?.tipo
      : null;

    if (ultimaCat && escolhido.tipo === ultimaCat) {
      const alternativa = candidatos.find(
        (c) =>
          c.tipo !== ultimaCat &&
          c.valor_atual - escolhido.valor_atual <= TOL,
      );
      if (alternativa) escolhido = alternativa;
    }

    // Agenda o escolhido
    resultado.push(escolhido.id);
    escolhido.blocos_restantes -= 1;
    escolhido.valor_atual += escolhido.passo;
  }

  return resultado;
}

/**
 * Sugere quebrar bloco longo em Pomodoro 25min quando taxa de acerto recente
 * cai abaixo do limiar — reduz Carga Cognitiva Intrínseca da sessão.
 * Retorna a duração sugerida em minutos (25 = quebrar, null = manter).
 */
export function sugerirQuebraPomodoro(
  duracaoAtualMin: number,
  ultimasTaxas: number[],
  limiar = 0.6,
): number | null {
  if (duracaoAtualMin <= 30) return null; // já está curto
  if (ultimasTaxas.length < 2) return null;
  const validas = ultimasTaxas.slice(0, 3).filter((t) => t > 0);
  if (validas.length < 2) return null;
  const media = validas.reduce((a, b) => a + b, 0) / validas.length;
  return media < limiar ? 25 : null;
}

/**
 * Ajuste de rota — janela de 5 sessões. Se desempenho < meta, aumenta peso (até +20%);
 * se desempenho > meta, reduz peso (até -20%).
 */
export interface SessaoMini {
  taxa_acerto: number | null;
  percepcao_conhecimento: number;
}
export function calcularAjusteRota(
  pesoAtual: number,
  ultimasSessoes: SessaoMini[],
  metaAcerto = 0.7,
): number {
  if (ultimasSessoes.length < 3) return pesoAtual;
  const ultimas = ultimasSessoes.slice(0, 5);
  const acertoMedio =
    ultimas.reduce((s, x) => s + (x.taxa_acerto ?? 0.5), 0) / ultimas.length;
  const delta = acertoMedio - metaAcerto;
  // delta positivo grande → reduz peso; negativo → aumenta
  const fator = 1 - Math.max(-0.2, Math.min(0.2, delta * 0.4));
  const novo = pesoAtual * fator;
  return Math.max(0.7, Math.min(2.0, Number(novo.toFixed(2))));
}

/**
 * SM-2 modulado — ease pelo nível subjetivo (1-5),
 * intervalo modulado pela dificuldade objetiva.
 */
export function calcularProximaRevisao(
  ease: number,
  intervaloDias: number,
  percepcao: number, // 1-5
  dificuldade: Dificuldade,
): { ease: number; intervalo: number } {
  // ajuste do ease pela percepção (q ~ 0..5)
  const q = percepcao;
  let novoEase = ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  novoEase = Math.max(1.3, novoEase);

  let novoIntervalo: number;
  if (intervaloDias <= 0) novoIntervalo = 1;
  else if (intervaloDias === 1) novoIntervalo = 3;
  else novoIntervalo = Math.round(intervaloDias * novoEase);

  // modulação por dificuldade objetiva
  const fatorDif: Record<Dificuldade, number> = { facil: 1.3, medio: 1.0, dificil: 0.7 };
  novoIntervalo = Math.max(1, Math.round(novoIntervalo * fatorDif[dificuldade]));

  return { ease: Number(novoEase.toFixed(2)), intervalo: novoIntervalo };
}

/**
 * Próximas 3 datas de revisão — escala fixa por dificuldade objetiva.
 * Evita sobreposição de datas que ocorria com ease dinâmico em intervalos curtos.
 */
const INTERVALOS_FIXOS: Record<Dificuldade, [number, number, number]> = {
  facil: [3, 10, 30],
  medio: [2, 7, 21],
  dificil: [1, 4, 14],
};

export function gerarProximasRevisoes(
  dificuldade: Dificuldade,
): { data: Date; ease: number; intervalo: number; ordem: number }[] {
  const intervalos = INTERVALOS_FIXOS[dificuldade];
  const hoje = new Date();
  return intervalos.map((dias, i) => {
    const data = new Date(hoje);
    data.setDate(hoje.getDate() + dias);
    return { data, ease: 2.5, intervalo: dias, ordem: i + 1 };
  });
}

/** ZDP (Vygotsky) — difícil + ≥85% de acerto */
export function detectarZDP(dificuldade: Dificuldade, taxaAcerto: number): boolean {
  return dificuldade === "dificil" && taxaAcerto >= 0.85;
}
