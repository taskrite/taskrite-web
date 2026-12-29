import React from 'react';
import { useAsyncScope } from '@/hooks/useAsyncScope';

/**
 * Tells async work whether its result may still touch the page: the same workspace must be open and the server
 * must not have refused access in the meantime.
 */
export function useTodoAccess(identity: string) {
  const scope = useAsyncScope(identity);
  const state = React.useRef({ generation: 0, denied: false });
  return React.useMemo(
    () => ({
      scope,
      /** For one request: a denial invalidates it for good, even when access returns before it finishes. */
      capture: () => {
        const inWorkspace = scope.capture();
        const { generation } = state.current;
        return () => inWorkspace() && !state.current.denied && state.current.generation === generation;
      },
      /** For a long-lived listener: works again once access returns. */
      captureListener: () => {
        const inWorkspace = scope.capture();
        return () => inWorkspace() && !state.current.denied;
      },
      grant: () => {
        state.current.denied = false;
      },
      deny: () => {
        state.current = { generation: state.current.generation + 1, denied: true };
      },
    }),
    [scope],
  );
}

export type TodoAccess = ReturnType<typeof useTodoAccess>;
