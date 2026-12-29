import React from 'react';
import API_URLS from '@/config/apiConfig';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/context/LanguageContext';
import { useAsyncScope } from '@/hooks/useAsyncScope';
import { authFetch } from '@/lib/api/apiClient';
import { ApiError, ensureApiSuccess, getApiErrorMessage } from '@/lib/api/apiErrors';
import { getSessionScopeVersion, SESSION_SCOPE_RESET_EVENT } from '@/lib/auth/sessionScope';
import { addSupportTicketResponse, updateSupportTicket } from '../api/supportTicketApi';
import { normalizeDrawerTicket } from '../api/ticketDrawerAdapter';
import type { SupportTicket, SupportTicketStatus, TicketResponse } from '../types';

async function fetchDrawerTicket(productId: number, ticketId: number) {
  const response = await authFetch(API_URLS.supportTicket(productId, ticketId));
  await ensureApiSuccess(response, 'support.manage');
  const ticket = normalizeDrawerTicket(await response.json(), productId);
  if (ticket.id !== ticketId) throw new ApiError(404, { operation: 'support.manage' });
  return ticket;
}

/** Changes after every sign-in, sign-out or account switch in this browser. */
function useSessionScopeVersion() {
  const [version, setVersion] = React.useState(getSessionScopeVersion);
  React.useEffect(() => {
    const reset = () => setVersion(getSessionScopeVersion());
    window.addEventListener(SESSION_SCOPE_RESET_EVENT, reset);
    return () => window.removeEventListener(SESSION_SCOPE_RESET_EVENT, reset);
  }, []);
  return version;
}

type SelectionInput = {
  ticketId: number | null;
  productId: number | null;
  /** The workspace chosen in the app; a deep link may show a ticket of another one. */
  selectedProductId: number | null;
  validationRevision: number | undefined;
};

/** What the drawer shows; `key` changes with everything that makes loaded data stale. */
export function useTicketDrawerSelection(input: SelectionInput) {
  const { ticketId, productId, selectedProductId, validationRevision } = input;
  const { user } = useAuth();
  const sessionScope = useSessionScopeVersion();
  const key = `${productId}:${selectedProductId}:${ticketId}:${user?.userId ?? ''}:${sessionScope}:${validationRevision ?? 0}`;
  return { ticketId, productId, sessionScope, key };
}

/** The selected ticket plus the drawer's quick actions. Results for a previous selection are dropped. */
export function useTicketDrawer(selection: ReturnType<typeof useTicketDrawerSelection>) {
  const { ticketId, productId, sessionScope, key: selectionKey } = selection;
  const { user } = useAuth();
  const { locale, t } = useI18n();
  const actionScope = useAsyncScope(selectionKey);
  const selected = React.useRef<string | null>(selectionKey);
  const loadGeneration = React.useRef(0);
  const [record, setRecord] = React.useState<{ key: string; value: SupportTicket } | null>(null);
  const ticket = record?.key === selectionKey ? record.value : null;
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [responseText, setResponseText] = React.useState('');
  const [submittingResponse, setSubmittingResponse] = React.useState(false);
  const [updatingStatus, setUpdatingStatus] = React.useState<SupportTicketStatus | null>(null);
  const [actionMessage, setActionMessage] = React.useState<string | null>(null);
  const loadErrorMessage = t('supportTickets.ticketDetailError');

  React.useLayoutEffect(() => {
    selected.current = selectionKey;
    return () => {
      selected.current = null;
    };
  }, [selectionKey]);

  /** A silent load refreshes the ticket on screen without the loading placeholder. */
  const loadTicket = React.useCallback(
    async (options?: { silent?: boolean }) => {
      const generation = ++loadGeneration.current;
      const isCurrent = () =>
        selected.current === selectionKey &&
        generation === loadGeneration.current &&
        sessionScope === getSessionScopeVersion();
      if (!ticketId || !productId || !user?.userId) {
        setRecord(null);
        setError(null);
        setLoading(false);
        return;
      }

      if (!options?.silent) setLoading(true);
      setError(null);
      try {
        const loaded = await fetchDrawerTicket(productId, ticketId);
        if (isCurrent()) setRecord({ key: selectionKey, value: loaded });
      } catch (requestError) {
        if (!isCurrent()) return;
        setRecord(null);
        setError(getApiErrorMessage(requestError, { locale, fallbackMessage: loadErrorMessage }));
      } finally {
        if (isCurrent() && !options?.silent) setLoading(false);
      }
    },
    [loadErrorMessage, productId, locale, selectionKey, sessionScope, ticketId, user?.userId],
  );

  React.useEffect(() => {
    setResponseText('');
  }, [ticketId, productId, user?.userId, sessionScope]);
  React.useLayoutEffect(() => {
    setActionMessage(null);
    setSubmittingResponse(false);
    setUpdatingStatus(null);
  }, [actionScope.key]);
  React.useEffect(() => {
    void loadTicket();
  }, [loadTicket]);

  /** Shows the stored change right away; the silent reload then replaces it with the server's version. */
  const patchTicket = (patch: (current: SupportTicket) => Partial<SupportTicket>) =>
    setRecord(current =>
      current?.key === selectionKey ? { ...current, value: { ...current.value, ...patch(current.value) } } : current,
    );

  const submitResponse = async () => {
    const content = responseText.trim();
    if (!content || !ticket || !ticketId || !productId || submittingResponse) return;
    const isCurrent = actionScope.capture();

    setSubmittingResponse(true);
    setActionMessage(null);
    try {
      await addSupportTicketResponse(productId, ticketId, content);
      if (!isCurrent()) return;
      const ownResponse: TicketResponse = {
        id: Date.now(),
        content,
        createdAt: new Date().toISOString(),
        author: {
          id: Number(user?.userId ?? 0),
          name: user?.name || user?.username || t('supportTickets.drawer.unknown'),
          department: '',
        },
        attachments: [],
        origin: 'human',
      };
      patchTicket(current => ({ responses: [...(current.responses || []), ownResponse] }));
      setResponseText('');
      setActionMessage(t('supportTickets.drawer.responseAdded'));
      void loadTicket({ silent: true });
    } catch (requestError) {
      if (isCurrent())
        setActionMessage(
          getApiErrorMessage(requestError, { locale, fallbackMessage: t('supportTickets.responseAddError') }),
        );
    } finally {
      if (isCurrent()) setSubmittingResponse(false);
    }
  };

  const updateStatus = async (status: SupportTicketStatus) => {
    if (!ticket || !ticketId || !productId || updatingStatus) return;
    const isCurrent = actionScope.capture();

    setUpdatingStatus(status);
    setActionMessage(null);
    try {
      await updateSupportTicket(productId, ticketId, { status, assignedTo: ticket.assignedTo?.id ?? null });
      if (!isCurrent()) return;
      patchTicket(() => ({ status }));
      setActionMessage(t('supportTickets.drawer.statusUpdated'));
      void loadTicket({ silent: true });
    } catch (requestError) {
      if (isCurrent())
        setActionMessage(
          getApiErrorMessage(requestError, { locale, fallbackMessage: t('supportTickets.statusUpdateError') }),
        );
    } finally {
      if (isCurrent()) setUpdatingStatus(null);
    }
  };

  return {
    ticket,
    loading,
    error,
    responseText,
    setResponseText,
    submittingResponse,
    submitResponse,
    updatingStatus,
    updateStatus,
    actionMessage,
  };
}
