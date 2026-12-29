import React from 'react';
import { getApiErrorMessage } from '@/lib/api/apiErrors';
import {
  fetchCustomerPortalSession,
  fetchCustomerPortalTicket,
  fetchPortalAttachmentPolicy,
} from '../api/customerPortal';
import type { CustomerPortalTicket, CustomerTicketAttachmentPolicy, CustomerTicketPortalSession } from '../types';
import { portalText } from '../utils/deskModel';
import { isWindowed, mergeSession, teamReplyMarker, upsertTicket } from '../utils/portalTickets';
import type { PortalToastMessage } from './usePortalToast';

const POLL_MS = 30_000;

/**
 * Requests of one portal link and the opened one of them. The access key must not change during the lifetime of
 * the hook: the page mounts a new view per key.
 */
export function usePortalSession(
  accessKey: string,
  locale: string,
  showToast: (tone: PortalToastMessage['tone'], text: string) => void,
) {
  // Late async results of a view that was already replaced must not write state or show toasts.
  const alive = React.useRef(true);
  React.useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const [session, setSession] = React.useState<CustomerTicketPortalSession | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [attachmentPolicy, setAttachmentPolicy] = React.useState<CustomerTicketAttachmentPolicy | null>(null);
  const seenTeamMessage = React.useRef(new Map<string, number>());

  const rememberTeamMessages = (tickets: CustomerPortalTicket[]) => {
    for (const ticket of tickets) seenTeamMessage.current.set(ticket.key, teamReplyMarker(ticket));
  };

  const load = React.useCallback(
    async (silent = false) => {
      if (!accessKey) {
        setLoadError(portalText(locale, 'invalidBody'));
        setLoading(false);
        return;
      }
      if (!silent) setLoading(true);
      try {
        const data = await fetchCustomerPortalSession(accessKey);
        if (!alive.current) return;
        if (silent) {
          const hasNewReply = data.tickets.some(
            ticket => teamReplyMarker(ticket) > (seenTeamMessage.current.get(ticket.key) ?? 0),
          );
          if (hasNewReply) showToast('info', portalText(locale, 'newReply'));
        }
        rememberTeamMessages(data.tickets);
        setSession(current => mergeSession(current, data));
        setLoadError(null);
        setSelectedId(current =>
          current && data.tickets.some(ticket => ticket.key === current) ? current : (data.tickets[0]?.key ?? null),
        );
      } catch (error) {
        if (alive.current && !silent) setLoadError(getApiErrorMessage(error, { locale, operation: 'report.manage' }));
      } finally {
        if (alive.current && !silent) setLoading(false);
      }
    },
    [accessKey, locale, showToast],
  );

  React.useEffect(() => {
    void load();
  }, [load]);

  // File sharing is optional: without a policy (e.g. not enabled on this server) the attach button stays disabled.
  const hasSession = Boolean(session?.customer);
  React.useEffect(() => {
    if (!accessKey || !hasSession) return;
    let cancelled = false;
    fetchPortalAttachmentPolicy(accessKey)
      .then(policy => {
        if (!cancelled) setAttachmentPolicy(policy);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [accessKey, hasSession]);

  const tickets = React.useMemo(() => session?.tickets ?? [], [session]);
  const selected = tickets.find(ticket => ticket.key === selectedId) ?? null;

  const replaceTicket = React.useCallback((updated: CustomerPortalTicket) => {
    rememberTeamMessages([updated]);
    setSession(current => (current ? { ...current, tickets: upsertTicket(current.tickets, updated) } : current));
  }, []);

  // The list only carries the latest messages; the opened ticket loads its complete conversation.
  const selectedKey = selected?.key;
  const selectedWindowed = selected ? isWindowed(selected) : false;
  React.useEffect(() => {
    if (!selectedKey || !selectedWindowed) return;
    const controller = new AbortController();
    fetchCustomerPortalTicket(accessKey, selectedKey, controller.signal)
      .then(full => {
        if (alive.current && !controller.signal.aborted) replaceTicket(full);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [accessKey, replaceTicket, selectedKey, selectedWindowed]);

  return {
    customer: session?.customer ?? null,
    hasLoaded: Boolean(session),
    loading,
    loadError,
    load,
    tickets,
    replaceTicket,
    selected,
    selectedId,
    setSelectedId,
    attachmentPolicy,
  };
}

/** Quiet refresh while the page is visible; paused while a message is on its way. */
export function usePortalPolling(load: (silent: boolean) => Promise<void>, paused: boolean) {
  React.useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible' && !paused) void load(true);
    }, POLL_MS);
    return () => window.clearInterval(id);
  }, [load, paused]);
}
