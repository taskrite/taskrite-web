/** Hour axis of a bar chart: round ticks from 0 up to at least the highest bar. */
export function hourAxis(peak: number, step: number, minimum = step) {
  const max = Math.max(minimum, Math.ceil(peak / step) * step);
  return { max, ticks: Array.from({ length: max / step + 1 }, (_, index) => index * step) };
}

/** Distance between ticks, so the axis keeps a readable number of them. */
export function hourAxisStep(peak: number) {
  if (peak <= 10) return 2;
  if (peak <= 50) return 10;
  if (peak <= 200) return 40;
  return Math.ceil(peak / 500) * 100;
}

/** Height in percent. Small amounts stay visible, and an empty bar keeps a thin line. */
export function barHeight(hours: number, max: number) {
  return hours > 0 ? Math.max(2, (hours / max) * 100) : 1.5;
}
