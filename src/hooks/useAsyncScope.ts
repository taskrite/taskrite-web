import { useCallback, useLayoutEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { useAuth } from '../context/AuthContext';
import { useProduct } from '../context/ProductContext';
import { getSessionScopeVersion, SESSION_SCOPE_RESET_EVENT } from '../lib/auth/sessionScope';

const subscribe = (notify: () => void) => {
  window.addEventListener(SESSION_SCOPE_RESET_EVENT, notify);
  return () => window.removeEventListener(SESSION_SCOPE_RESET_EVENT, notify);
};

/** UI ownership only. Authentication and request scope remain in authFetch. */
export function useAsyncScope(identity: string) {
  const epoch = useSyncExternalStore(subscribe, getSessionScopeVersion, getSessionScopeVersion);
  const key = JSON.stringify([identity, epoch]);
  const owner = useRef({ key, mounted: false, lifetime: 0 });
  useLayoutEffect(() => {
    owner.current = { key, mounted: true, lifetime: owner.current.lifetime + 1 };
    return () => {
      owner.current.mounted = false;
      owner.current.lifetime += 1;
    };
  }, [key]);
  const capture = useCallback(() => {
    const lifetime = owner.current.lifetime;
    return () =>
      owner.current.mounted &&
      owner.current.key === key &&
      owner.current.lifetime === lifetime &&
      getSessionScopeVersion() === epoch;
  }, [key, epoch]);
  return useMemo(() => ({ key, capture }), [key, capture]);
}

export function useWorkspaceAsyncScope() {
  const { user } = useAuth();
  const { currentProductId, currentAccountId } = useProduct();
  const scope = useAsyncScope(
    JSON.stringify([user?.userId ?? null, currentAccountId ?? null, currentProductId ?? null]),
  );
  const enabled = Boolean(user?.userId && currentProductId);
  return useMemo(() => ({ ...scope, enabled }), [scope, enabled]);
}

/** One request stream per hook instance; abort is an optimization, ownership is the guard. */
export function useLatestRequest(scope: ReturnType<typeof useAsyncScope>) {
  const active = useRef<{ controller: AbortController; generation: number } | null>(null);
  const generation = useRef(0);
  const cancel = useCallback(() => {
    generation.current += 1;
    active.current?.controller.abort();
    active.current = null;
  }, []);
  useLayoutEffect(() => cancel, [scope.key, cancel]);
  const begin = useCallback(() => {
    cancel();
    const controller = new AbortController();
    const currentGeneration = generation.current;
    const ownsScope = scope.capture();
    active.current = { controller, generation: currentGeneration };
    return {
      signal: controller.signal,
      isCurrent: () => ownsScope() && !controller.signal.aborted && generation.current === currentGeneration,
    };
  }, [cancel, scope]);
  return useMemo(() => ({ begin, cancel }), [begin, cancel]);
}
