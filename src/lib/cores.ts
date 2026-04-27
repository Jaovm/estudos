// Paleta para cores de identificação visual de cada disciplina
export const CORES_DISCIPLINA = [
  "#6366f1", // indigo
  "#10b981", // emerald
  "#f59e0b", // amber
  "#ec4899", // pink
  "#06b6d4", // cyan
  "#8b5cf6", // violet
  "#ef4444", // red
  "#14b8a6", // teal
  "#f97316", // orange
  "#84cc16", // lime
];

export function corParaIndice(i: number) {
  return CORES_DISCIPLINA[i % CORES_DISCIPLINA.length];
}
