// Helpers de data sensíveis ao fuso LOCAL do navegador (Req 1).
// O Postgres salva created_at em UTC. Para que "hoje", "ontem" e o histograma
// reflitam a percepção do usuário (fuso do dispositivo), agrupamos pelo dia
// LOCAL — não pelo dia em UTC.

/** Retorna 'YYYY-MM-DD' no fuso LOCAL do dispositivo. */
export function chaveDiaLocal(d: Date | string): string {
  const dt = typeof d === "string" ? new Date(d) : d;
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

/** True se as duas datas caem no mesmo dia LOCAL. */
export function ehMesmoDiaLocal(a: Date | string, b: Date | string): boolean {
  return chaveDiaLocal(a) === chaveDiaLocal(b);
}

/** Diferença em dias LOCAIS entre `iso` (YYYY-MM-DD) e hoje. Negativo = passado. */
export function diasEntreHojeLocal(iso: string): number {
  const hoje = new Date();
  const a = new Date(iso + "T00:00:00"); // interpreta como local
  const h = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  return Math.round((a.getTime() - h.getTime()) / 86400000);
}

/** Formata uma Date local como dd/MM. */
export function formatarDDMM(d: Date): string {
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
}
