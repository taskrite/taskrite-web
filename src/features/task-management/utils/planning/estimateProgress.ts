const MINUTES_PER_HOUR = 60;

export type EstimateProgress = {
  /** Minutes; `remaining` and `total` are null when there is no estimate to compare with. */
  spent: number;
  remaining: number | null;
  total: number | null;
  over: number;
  percent: number;
};

/** Time logged against the estimate. Remaining is the saved value, or the original estimate minus the time logged. */
export function estimateProgress({
  trackedHours,
  original,
  remaining: savedRemaining,
}: {
  trackedHours: number;
  original: number | null;
  remaining: number | null | undefined;
}): EstimateProgress {
  const spent = Math.max(0, Math.round(trackedHours * MINUTES_PER_HOUR));
  const remaining = savedRemaining ?? (original != null ? Math.max(0, original - spent) : null);
  const total = remaining != null ? spent + remaining : null;
  return {
    spent,
    remaining,
    total,
    over: original != null ? Math.max(0, spent - original) : 0,
    percent: total ? Math.min(100, Math.round((spent / total) * 100)) : 0,
  };
}
