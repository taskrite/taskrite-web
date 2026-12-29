import React from 'react';
import { WORKSPACE_AUTHORIZATION_CHANGED_EVENT } from '@/lib/auth/workspaceAuthorizationEvents';
import { useClockworkScopeVersion } from './useClockworkTasks';

export type ScopeGuard = {
  /** The scope this guard was made for is still the one on screen. */
  isActive: () => boolean;
  /** Returns a check that turns false once the scope changes or access is refused. */
  capture: () => () => boolean;
  /** The server refused access: every check captured before this fails. */
  revoke: () => void;
};

/** Identifies whose worklogs are on screen, and guards answers that arrive after that changed. */
export function useClockworkScope(userId?: number, accountId?: number | null, productId?: number | null) {
  const sessionVersion = useClockworkScopeVersion();
  const [authorizationEpoch, setAuthorizationEpoch] = React.useState(0);
  React.useEffect(() => {
    const invalidate = (event: Event) => {
      const changedProductId = (event as CustomEvent<{ productId?: number }>).detail?.productId;
      if (changedProductId === undefined || changedProductId === productId) setAuthorizationEpoch(value => value + 1);
    };
    window.addEventListener(WORKSPACE_AUTHORIZATION_CHANGED_EVENT, invalidate);
    return () => window.removeEventListener(WORKSPACE_AUTHORIZATION_CHANGED_EVENT, invalidate);
  }, [productId]);

  const scope = `${userId ?? ''}:${accountId ?? ''}:${productId ?? ''}:${sessionVersion}:${authorizationEpoch}`;
  const activeScope = React.useRef(scope);
  React.useLayoutEffect(() => {
    activeScope.current = scope;
  }, [scope]);

  const accessRevision = React.useRef(0);
  const guard = React.useMemo<ScopeGuard>(() => {
    const isActive = () => activeScope.current === scope;
    return {
      isActive,
      capture: () => {
        const revision = accessRevision.current;
        return () => isActive() && revision === accessRevision.current;
      },
      revoke: () => {
        accessRevision.current += 1;
      },
    };
  }, [scope]);
  return { scope, guard };
}
