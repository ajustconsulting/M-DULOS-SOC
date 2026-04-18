/** Extrai total.num.queries da saída de `unbound-control stats` / `stats_noreset`. */
export function parseUnboundTotalQueries(statsText: string): number | null {
  const m = statsText.match(/total\.num\.queries=(\d+)/);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  return Number.isNaN(n) ? null : n;
}
