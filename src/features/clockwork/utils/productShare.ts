export type ProductHours = { project: string; hours: number };

const GAP_COLOR = 'var(--tr-color-surface-primary)';
const GAP_DEGREES = 1;

/** At most `limit` products: the largest ones, with the rest summed into the last. Expects them sorted by hours. */
export function topProducts(totals: ProductHours[], limit: number, restLabel: string): ProductHours[] {
  if (totals.length <= limit) return totals;
  const rest = totals.slice(limit - 1);
  return [
    ...totals.slice(0, limit - 1),
    { project: restLabel, hours: rest.reduce((sum, item) => sum + item.hours, 0) },
  ];
}

/** Background of a ring with one coloured arc per value and a thin gap after each. */
export function shareRing(values: number[], total: number, colors: string[]) {
  let angle = 0;
  const arcs = values.map((value, index) => {
    const from = angle;
    angle += (value / Math.max(total, 0.0001)) * 360;
    const gapStart = Math.max(from, angle - GAP_DEGREES);
    return `${colors[index]} ${from}deg ${gapStart}deg, ${GAP_COLOR} ${gapStart}deg ${angle}deg`;
  });
  return `conic-gradient(${arcs.join(', ')})`;
}
