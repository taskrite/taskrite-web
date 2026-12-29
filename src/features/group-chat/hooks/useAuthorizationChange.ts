import { useEffect } from 'react';
import { WORKSPACE_AUTHORIZATION_CHANGED_EVENT } from '@/lib/auth/workspaceAuthorizationEvents';

/** Calls `onChange` when access rights change in this workspace (or in one the event does not name). */
export function useAuthorizationChange(productId: number | undefined, onChange: () => void) {
  useEffect(() => {
    const handle = (event: Event) => {
      const changedProduct = (event as CustomEvent<{ productId?: number }>).detail?.productId;
      if (changedProduct == null || changedProduct === productId) onChange();
    };
    window.addEventListener(WORKSPACE_AUTHORIZATION_CHANGED_EVENT, handle);
    return () => window.removeEventListener(WORKSPACE_AUTHORIZATION_CHANGED_EVENT, handle);
  }, [productId, onChange]);
}
