import React from 'react';
import { useAuth } from '@/context/AuthContext';
import { useProduct } from '@/context/ProductContext';
import { useAsyncScope, useLatestRequest } from '@/hooks/useAsyncScope';
import { WORKSPACE_AUTHORIZATION_CHANGED_EVENT } from '@/lib/auth/workspaceAuthorizationEvents';

/**
 * Who and what the loaded data belongs to: user, workspace, product, session and the permissions they had.
 * When any of them changes, open requests are dropped and `key` changes.
 */
export function useDeliveryScope() {
  const { user } = useAuth();
  const { currentAccountId, currentProductId } = useProduct();
  const [authorizationEpoch, renewAuthorization] = React.useReducer((epoch: number) => epoch + 1, 0);
  const scope = useAsyncScope(JSON.stringify([user?.userId, currentAccountId, currentProductId, authorizationEpoch]));
  const requests = useLatestRequest(scope);

  React.useEffect(() => {
    const invalidate = (event: Event) => {
      const productId = (event as CustomEvent<{ productId?: number }>).detail?.productId;
      if (productId !== undefined && productId !== currentProductId) return;
      requests.cancel();
      renewAuthorization();
    };
    window.addEventListener(WORKSPACE_AUTHORIZATION_CHANGED_EVENT, invalidate);
    return () => window.removeEventListener(WORKSPACE_AUTHORIZATION_CHANGED_EVENT, invalidate);
  }, [currentProductId, requests]);

  return { key: scope.key, requests };
}

export type DeliveryScope = ReturnType<typeof useDeliveryScope>;
