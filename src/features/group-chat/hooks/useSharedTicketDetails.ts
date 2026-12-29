import React from 'react';
import API_URLS from '@/config/apiConfig';
import { useAuth } from '@/context/AuthContext';
import { useProduct } from '@/context/ProductContext';
import { useWorkspaceExperience } from '@/context/WorkspaceExperienceContext';
import { authFetch } from '@/lib/api/apiClient';
import { WORKSPACE_AUTHORIZATION_CHANGED_EVENT } from '@/lib/auth/workspaceAuthorizationEvents';
import { normalizeTicketSla } from '@/features/support-tickets/api/supportTicketApi';
import type { TicketSla } from '@/features/support-tickets/types';
import type { SupportTicket } from '../types';

type TicketCardData = SupportTicket & { sla?: TicketSla };

export function useSharedTicketDetails(ticketId: number) {
  const { user } = useAuth();
  const { currentProductId, currentAccountId } = useProduct();
  const { authorizationStatus, productRoleName } = useWorkspaceExperience();
  const [revision, setRevision] = React.useState(0);
  React.useEffect(() => {
    const invalidate = (event: Event) => {
      const product = (event as CustomEvent<{ productId?: number }>).detail?.productId;
      if (product == null || product === currentProductId) setRevision(value => value + 1);
    };
    window.addEventListener(WORKSPACE_AUTHORIZATION_CHANGED_EVENT, invalidate);
    return () => window.removeEventListener(WORKSPACE_AUTHORIZATION_CHANGED_EVENT, invalidate);
  }, [currentProductId]);
  const key = `${user?.userId}:${currentAccountId}:${currentProductId}:${productRoleName}:${ticketId}:${revision}`;
  const allowed = Boolean(
    user?.userId &&
    currentProductId &&
    authorizationStatus === 'authorized' &&
    Number.isSafeInteger(ticketId) &&
    ticketId > 0,
  );
  const [result, setResult] = React.useState<{ key: string; ticket: TicketCardData | null }>();

  React.useEffect(() => {
    if (!allowed || !currentProductId) return;
    const controller = new AbortController();
    setResult(undefined);
    void authFetch(API_URLS.supportTicket(currentProductId, ticketId), { signal: controller.signal, cache: 'no-store' })
      .then(async response => {
        if (!response.ok) throw new Error('Ticket unavailable');
        const { ticket } = await response.json();
        if (
          Number(ticket?.id) !== ticketId ||
          (ticket.productId != null && Number(ticket.productId) !== currentProductId)
        )
          throw new Error('Ticket mismatch');
        if (!controller.signal.aborted)
          setResult({ key, ticket: { ...ticket, sla: normalizeTicketSla(ticket.sla, ticket.status) } });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ key, ticket: null });
      });
    return () => controller.abort();
  }, [allowed, currentProductId, key, ticketId]);

  return {
    ticket: allowed && result?.key === key ? result.ticket : null,
    loading: allowed && result?.key !== key,
  };
}
