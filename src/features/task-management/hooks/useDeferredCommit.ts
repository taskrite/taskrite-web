import React from 'react';

/**
 * Runs an action after a delay unless it is cancelled first: the basis for "Deleted · Undo" toasts without a
 * server-side restore endpoint.
 *
 * Pending actions are committed immediately (never dropped) when:
 *  - `flushAll()` is called, e.g. because the workspace scope changes,
 *  - the component unmounts, or
 *  - the page is being hidden or unloaded (`pagehide`).
 * If the request cannot complete while the page unloads, the record simply stays; a pending delete never
 * leaves the UI and the server disagreeing in the unsafe direction.
 */
export function useDeferredCommit(delayMs = 5000) {
  const pending = React.useRef(
    new Map<string, { timer: ReturnType<typeof setTimeout>; run: () => Promise<void> | void }>(),
  );

  const commit = React.useCallback((key: string) => {
    const entry = pending.current.get(key);
    if (!entry) return;
    clearTimeout(entry.timer);
    pending.current.delete(key);
    void entry.run();
  }, []);

  const flushAll = React.useCallback(() => {
    for (const key of Array.from(pending.current.keys())) commit(key);
  }, [commit]);

  /** Schedules `run`. A pending action with the same key is committed first. */
  const schedule = React.useCallback(
    (key: string, run: () => Promise<void> | void) => {
      commit(key);
      const timer = setTimeout(() => commit(key), delayMs);
      pending.current.set(key, { timer, run });
    },
    [commit, delayMs],
  );

  /** Cancels a pending action. Returns false when it already ran (too late to undo). */
  const cancel = React.useCallback((key: string) => {
    const entry = pending.current.get(key);
    if (!entry) return false;
    clearTimeout(entry.timer);
    pending.current.delete(key);
    return true;
  }, []);

  React.useEffect(() => {
    window.addEventListener('pagehide', flushAll);
    return () => {
      window.removeEventListener('pagehide', flushAll);
      flushAll();
    };
  }, [flushAll]);

  return { schedule, cancel, flushAll, isPending: (key: string) => pending.current.has(key) };
}
