import React from 'react';
import type { useAsyncScope } from '@/hooks/useAsyncScope';

export type MutationGuard = {
  /** Call before a request; the returned check tells whether its result may still change the screen. */
  capture: () => () => boolean;
  /** The server refused access: results of requests already on their way no longer count. */
  revoke: () => void;
};

/** Ownership of a running save or delete: the workspace is still open and access was not taken away meanwhile. */
export function useMutationGuard(scope: ReturnType<typeof useAsyncScope>): MutationGuard {
  const accessRevision = React.useRef(0);
  const capture = React.useCallback(() => {
    const ownsScope = scope.capture();
    const revision = accessRevision.current;
    return () => ownsScope() && revision === accessRevision.current;
  }, [scope]);
  const revoke = React.useCallback(() => {
    accessRevision.current += 1;
  }, []);
  return React.useMemo(() => ({ capture, revoke }), [capture, revoke]);
}
