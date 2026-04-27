interface Props {
  /** peso entre 0.7 e 2.0 */
  peso: number;
}

export function BarraPeso({ peso }: Props) {
  const min = 0.7;
  const max = 2.0;
  const pct = Math.max(0, Math.min(1, (peso - min) / (max - min)));
  return (
    <div className="relative h-2 w-full overflow-hidden rounded-full bg-muted">
      <div
        className="absolute inset-y-0 left-0 rounded-full"
        style={{
          width: `${pct * 100}%`,
          background:
            "linear-gradient(to right, var(--color-success), var(--color-muted-foreground), var(--color-warning))",
        }}
      />
      <div
        className="absolute top-1/2 h-3 w-3 -translate-y-1/2 -translate-x-1/2 rounded-full border-2 border-background bg-foreground shadow"
        style={{ left: `${pct * 100}%` }}
      />
    </div>
  );
}
