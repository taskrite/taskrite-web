import React from 'react';
import type { ProductRoleCatalogItem } from '@/config/productRoles';
import { useAuth } from '@/context/AuthContext';
import { useLatestRequest, type useAsyncScope } from '@/hooks/useAsyncScope';
import type { DetailStatus } from '../api/directoryDetail';
import { fetchProductInvitationsResponse } from '../api/productManagementApi';
import { parseInvitations } from '../api/productMemberAdapters';
import type { Product, TeamInvitation } from '../types';
import { getPendingInvitations, isPendingInvitation, type ProductOpsSignal } from '../utils/productManagementViewModel';

/** Invitations sent for the opened product. Only its manager may read them, so nobody else sends the request. */
export function useProductInvitations({
  scope,
  selectedProductId,
  productRoles,
  isDetail,
  onDetailFailure,
  updateSignal,
}: {
  scope: ReturnType<typeof useAsyncScope>;
  selectedProductId: number | undefined;
  productRoles: ProductRoleCatalogItem[];
  isDetail: boolean;
  onDetailFailure: (status: DetailStatus) => void;
  updateSignal: (productId: number, changes: Partial<ProductOpsSignal>) => void;
}) {
  const currentUserId = useAuth().user?.userId;
  const [invitations, setInvitations] = React.useState<TeamInvitation[]>([]);
  const invitationRequest = useLatestRequest(scope);

  const fetchInvitations = React.useCallback(
    async (product: Product) => {
      const request = invitationRequest.begin();
      if (!currentUserId || Number(currentUserId) !== Number(product.managerUserId)) {
        setInvitations([]);
        return;
      }
      try {
        const response = await fetchProductInvitationsResponse(product.id);
        if (!request.isCurrent()) return;
        if (!response.ok) {
          setInvitations([]);
          if (isDetail) onDetailFailure(response.status === 401 || response.status === 403 ? 'forbidden' : 'error');
          return;
        }
        const data = await response.json();
        if (!request.isCurrent()) return;
        const loaded = parseInvitations(data, product.id, productRoles);
        setInvitations(loaded);
        updateSignal(product.id, {
          invitationsLoaded: true,
          pendingInvitations: loaded.filter(isPendingInvitation).length,
        });
      } catch {
        if (!request.isCurrent()) return;
        setInvitations([]);
        if (isDetail) onDetailFailure('error');
      }
    },
    [onDetailFailure, updateSignal, productRoles, currentUserId, isDetail, invitationRequest],
  );

  const clearInvitations = React.useCallback(() => setInvitations([]), []);

  const pending = React.useMemo(
    () => getPendingInvitations(invitations, selectedProductId),
    [selectedProductId, invitations],
  );
  const history = invitations.filter(item => item.productId === selectedProductId && !isPendingInvitation(item));

  return { pending, history, fetchInvitations, clearInvitations };
}
