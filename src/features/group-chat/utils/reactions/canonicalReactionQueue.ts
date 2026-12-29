/** Events invalidate snapshots; their arrival order is never treated as server order. */
export function createCanonicalReactionQueue<T>(options: {
  load: (id: string, signal: AbortSignal) => Promise<T>;
  apply: (id: string, value: T) => void;
  denied: () => void;
  delay?: number;
}) {
  const pending = new Map<string, number>();
  const active = new Map<string, AbortController>();
  let disposed = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let sequence = 0;
  const schedule = () => {
    if (!disposed && !timer && pending.size) timer = setTimeout(pump, options.delay ?? 150);
  };
  const pump = () => {
    timer = undefined;
    if (disposed) return;
    for (const [id, version] of pending) {
      if (active.size >= 4) break;
      if (active.has(id)) continue;
      const controller = new AbortController();
      active.set(id, controller);
      void options
        .load(id, controller.signal)
        .then(value => {
          if (!disposed && pending.get(id) === version) options.apply(id, value);
        })
        .catch(error => {
          if (!disposed && (error?.status === 401 || error?.status === 403)) {
            dispose();
            options.denied();
          }
          // Transient failures wait for another event/reconnect, not an unbounded retry loop.
        })
        .finally(() => {
          active.delete(id);
          if (pending.get(id) === version) pending.delete(id);
          schedule();
        });
    }
  };
  const dispose = () => {
    disposed = true;
    if (timer) clearTimeout(timer);
    pending.clear();
    active.forEach(controller => controller.abort());
  };
  return {
    invalidate(id: string) {
      if (disposed) return;
      pending.set(id, ++sequence);
      schedule();
    },
    dispose,
  };
}
