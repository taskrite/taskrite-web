import React from 'react';
import type { ProductRoleCatalogItem } from '@/config/productRoles';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { ensureApiSuccess, getApiErrorMessage } from '@/lib/api/apiErrors';
import {
  acceptInvitationResponse,
  fetchMyInvitationsResponse,
  rejectInvitationResponse,
} from '../api/productManagementApi';
import { parseInvitations } from '../api/productMemberAdapters';
import type { TeamInvitation } from '../types';
import type { ProductManagementCopy } from '../utils/productManagementCopy';
import { isPendingInvitation } from '../utils/productManagementViewModel';

/** Invitations the signed-in user received, with accept and reject. */
export function useMyInvitations({
  copy,
  productRoles,
  refreshProducts,
}: {
  copy: ProductManagementCopy;
  productRoles: ProductRoleCatalogItem[];
  refreshProducts: () => Promise<void>;
}) {
  const { locale } = useI18n();
  const { addNotification } = useNotification();
  const userId = useAuth().user?.userId;
  const [invitations, setInvitations] = React.useState<TeamInvitation[]>([]);
  const [loading, setLoading] = React.useState(false);

  const fetchMyInvitations = React.useCallback(async () => {
    if (!userId) return;
    try {
      setLoading(true);
      const response = await fetchMyInvitationsResponse();
      await ensureApiSuccess(response, 'product.manage');
      setInvitations(parseInvitations(await response.json(), 0, productRoles));
    } catch (error) {
      addNotification(getApiErrorMessage(error, { locale, operation: 'product.manage' }), 'error');
      setInvitations([]);
    } finally {
      setLoading(false);
    }
  }, [locale, addNotification, productRoles, userId]);

  React.useEffect(() => {
    if (userId) void fetchMyInvitations();
  }, [fetchMyInvitations, userId]);

  const answer = async (send: () => Promise<Response>, successMessage: string) => {
    try {
      await ensureApiSuccess(await send(), 'product.manage');
      addNotification(successMessage, 'success');
      await fetchMyInvitations();
      await refreshProducts();
    } catch (error) {
      addNotification(getApiErrorMessage(error, { locale, operation: 'product.manage' }), 'error');
    }
  };

  return {
    invitations,
    loading,
    pendingCount: React.useMemo(() => invitations.filter(isPendingInvitation).length, [invitations]),
    accept: (invitationId: number) => answer(() => acceptInvitationResponse(invitationId), copy.invitationAccepted),
    reject: (invitationId: number) => answer(() => rejectInvitationResponse(invitationId), copy.invitationRejected),
  };
}
