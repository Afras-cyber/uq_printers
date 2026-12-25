/** Clean axis steps (1, 2 or 5 × 10ⁿ) from 0 to at least `max`; whole numbers only. */
export function axisTicks(max: number, count = 4): number[] {
  if (max <= 0) return [0, 1];
  const rough = max / count;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, ([1, 2, 5, 10].find((n) => n * power >= rough) ?? 10) * power);
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}

const plain = new Intl.NumberFormat("en");
const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

/** One style per axis: in full under 10,000, compact (20K) above. */
export const tickLabel = (tick: number, max: number) =>
  (max < 10_000 ? plain : compact).format(tick);
