import React from 'react';
import { getSessionScopeVersion, SESSION_SCOPE_RESET_EVENT } from '@/lib/auth/sessionScope';
import { fetchTaskForTimeEntry } from '../api/clockworkApi';
import type { Task } from '../types';

function subscribe(notify: () => void) {
  window.addEventListener(SESSION_SCOPE_RESET_EVENT, notify);
  return () => window.removeEventListener(SESSION_SCOPE_RESET_EVENT, notify);
}

// One page-local queue per authenticated workspace generation. No global task cache.
function createQueue(productId: number | null) {
  const cache = new Map<number, Task>();
  const pending = new Map<number, Promise<Task | null>>();
  const queue: Array<{ id: number; finish: (task: Task | null) => void }> = [];
  let wanted = new Set<number>();
  let active = 0;
  function pump() {
    while (active < 6 && queue.length) {
      const item = queue.shift()!;
      if (!productId || !wanted.has(item.id)) {
        pending.delete(item.id);
        item.finish(null);
        continue;
      }
      active++;
      void fetchTaskForTimeEntry(item.id, productId)
        .catch(() => null)
        .then(task => {
          if (task) cache.set(item.id, task);
          item.finish(task);
        })
        .finally(() => {
          active--;
          pending.delete(item.id);
          pump();
        });
    }
  }
  return {
    want(ids: number[]) {
      wanted = new Set(ids);
    },
    load(id: number): Promise<Task | null> {
      if (cache.has(id)) return Promise.resolve(cache.get(id)!);
      const existing = pending.get(id);
      if (existing) return existing;
      const promise = new Promise<Task | null>(finish => queue.push({ id, finish }));
      pending.set(id, promise);
      pump();
      return promise;
    },
  };
}

export function useClockworkScopeVersion() {
  return React.useSyncExternalStore(subscribe, getSessionScopeVersion, getSessionScopeVersion);
}

export function useClockworkTasks(ids: number[], productId: number | null, identity: string) {
  const version = useClockworkScopeVersion();
  const scope = `${identity}:${productId}:${version}`;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a new queue per session scope drops results from the previous scope
  const loader = React.useMemo(() => createQueue(productId), [productId, scope]);
  const key = Array.from(new Set(ids.filter(id => Number.isInteger(id) && id > 0)))
    .sort((a, b) => a - b)
    .join(',');
  const [snapshot, setSnapshot] = React.useState({ scope, tasks: new Map<number, Task>() });
  React.useEffect(() => {
    let live = true;
    const requested = key ? key.split(',').map(Number) : [];
    loader.want(requested);
    void Promise.all(requested.map(async id => [id, await loader.load(id)] as const)).then(pairs => {
      if (!live || version !== getSessionScopeVersion()) return;
      setSnapshot({ scope, tasks: new Map(pairs.filter((pair): pair is readonly [number, Task] => pair[1] !== null)) });
    });
    return () => {
      live = false;
      loader.want([]);
    };
  }, [key, loader, scope, version]);
  // Scope is checked during render, before effects can run.
  return React.useMemo(() => (snapshot.scope === scope ? snapshot.tasks : new Map<number, Task>()), [snapshot, scope]);
}
