import React from 'react';
import { fetchTimeEntries } from '../api/clockworkApi';
import type { TimeEntry, WorkPeriod } from '../types';
import { previousPeriod, timeEntriesQuery, withDateOnly } from '../utils/period';

/** Worklogs of the period before the chosen one; null until they are loaded, when disabled, or when that failed. */
export function usePreviousPeriodEntries({
  scope,
  productId,
  period,
  userId,
  enabled,
}: {
  scope: string;
  productId: number | null;
  period: WorkPeriod;
  userId: number | null;
  enabled: boolean;
}) {
  const query = React.useMemo(
    () => (enabled && productId ? timeEntriesQuery(productId, previousPeriod(period), userId).toString() : null),
    [enabled, period, productId, userId],
  );
  const key = query && `${scope}|${query}`;
  const [snapshot, setSnapshot] = React.useState<{ key: string; entries: TimeEntry[] } | null>(null);
  React.useEffect(() => {
    if (!key || !query) return;
    let active = true;
    fetchTimeEntries(new URLSearchParams(query))
      .then(data => {
        if (active && Array.isArray(data)) setSnapshot({ key, entries: withDateOnly(data) });
      })
      .catch(() => {
        /* The comparison is optional; the page works without it. */
      });
    return () => {
      active = false;
    };
    // `period` is listed on purpose: choosing the same dates again reloads the comparison with the worklogs.
  }, [key, period, query]);

  return key && snapshot?.key === key ? snapshot.entries : null;
}
