/**
 * Bundles bursts of change events into single refreshes and never runs two at once: events during a refresh cause
 * exactly one more run after it, so the last read always includes the last change.
 */
export function createRefreshQueue(refresh: () => Promise<void>, delay: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let active = true;
  let running = false;
  let queued = false;

  const run = async () => {
    if (running) {
      queued = true;
      return;
    }
    running = true;
    await refresh();
    running = false;
    if (queued) {
      queued = false;
      schedule();
    }
  };

  /** Does nothing once the queue was stopped. */
  const schedule = () => {
    if (!active || timer) return;
    timer = setTimeout(() => {
      timer = undefined;
      void run();
    }, delay);
  };

  const stop = () => {
    active = false;
    if (timer) clearTimeout(timer);
  };

  return { schedule, stop };
}
