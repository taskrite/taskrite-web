import React from 'react';
import { fetchTimeEntries } from '../api/clockworkApi';
import type { RequestFailure, TimeEntry, WorkPeriod } from '../types';
import { timeEntriesQuery, withDateOnly } from '../utils/period';
import type { ScopeGuard } from './useClockworkScope';
import { useScopedState } from './useScopedState';

// Stable empty fallback while a new scope loads, so memos do not recompute every render.
const NO_ENTRIES: TimeEntry[] = [];

/** Worklogs of the period. `onDenied` closes everything that still shows worklogs and must be stable per scope. */
export function useTimeEntries({
  scope,
  guard,
  productId,
  period,
  userId,
  onDenied,
}: {
  scope: string;
  guard: ScopeGuard;
  productId: number | null;
  period: WorkPeriod;
  userId: number | null;
  onDenied: () => void;
}) {
  const [entries, setEntries] = useScopedState(scope, NO_ENTRIES);
  const [loading, setLoading] = React.useState(false);
  const [failure, setFailure] = React.useState<RequestFailure | null>(null);
  const latestRequest = React.useRef(0);

  const refresh = React.useCallback(async () => {
    const request = ++latestRequest.current;
    if (!productId) {
      setEntries([]);
      setFailure(null);
      setLoading(false);
      return;
    }

    // Not `guard.capture()`: after a refusal this same request still has to end the loading state.
    const current = () => request === latestRequest.current && guard.isActive();
    setLoading(true);
    setFailure(null);
    try {
      const data = await fetchTimeEntries(timeEntriesQuery(productId, period, userId));
      if (current()) setEntries(withDateOnly(data));
    } catch (error) {
      if (!current()) return;
      const { status } = error as RequestFailure;
      if (status === 401 || status === 403) {
        guard.revoke();
        setEntries([]);
        onDenied();
      }
      setFailure({ status });
    } finally {
      if (current()) setLoading(false);
    }
  }, [guard, onDenied, period, productId, setEntries, userId]);

  React.useEffect(() => {
    void refresh();
    return () => {
      // eslint-disable-next-line react-hooks/exhaustive-deps -- request counter, not a DOM ref: cleanup must act on the current value
      latestRequest.current++;
    };
  }, [refresh]);

  return { entries, loading, failure, refresh };
}
