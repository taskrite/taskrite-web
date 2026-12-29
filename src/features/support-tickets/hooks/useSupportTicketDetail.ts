import React from 'react';
import { errorStatus } from '@/lib/api/errorShape';
import type { SupportTicket } from '../types';

export type TicketDetailState = 'loading' | 'ready' | 'forbidden' | 'not-found' | 'error';

const STATE_BY_STATUS: Record<number, TicketDetailState> = {
  401: 'forbidden',
  403: 'forbidden',
  404: 'not-found',
  410: 'not-found',
};

export type LoadTicketOptions = {
  /** The result is dropped when this returns false. */
  isCurrent?: () => boolean;
  /** Runs only after this load succeeded and was not replaced by a newer one. */
  afterLoad?: () => Promise<void>;
};

/** The ticket of the detail page. Only the most recent load may change what is shown. */
export function useSupportTicketDetail(
  routeTicketId: number | null,
  loadTicket: (ticketId: number) => Promise<SupportTicket>,
) {
  const [ticket, setTicket] = React.useState<SupportTicket | null>(null);
  const [state, setState] = React.useState<TicketDetailState>('loading');
  const latestRequest = React.useRef(0);
  /** The ticket on screen, for realtime handlers and requests that outlive a render. */
  const ticketRef = React.useRef<SupportTicket | null>(null);

  React.useEffect(
    () => () => {
      latestRequest.current += 1;
    },
    [],
  );
  React.useEffect(() => {
    ticketRef.current = ticket;
  }, [ticket]);

  const load = React.useCallback(
    async (ticketId: number, { isCurrent, afterLoad }: LoadTicketOptions = {}) => {
      const request = ++latestRequest.current;
      const superseded = () => request !== latestRequest.current || isCurrent?.() === false;
      // Refreshing the ticket on screen keeps it visible.
      setState(current => (ticketRef.current?.id === ticketId && current === 'ready' ? 'ready' : 'loading'));
      try {
        const loaded = await loadTicket(ticketId);
        if (superseded()) return;
        setTicket(loaded);
        setState('ready');
      } catch (error) {
        if (superseded()) return;
        setTicket(null);
        setState(STATE_BY_STATUS[errorStatus(error) ?? 0] ?? 'error');
        return;
      }
      await afterLoad?.();
    },
    [loadTicket],
  );

  React.useEffect(() => {
    if (routeTicketId) void load(routeTicketId);
    else setState('not-found');
  }, [routeTicketId, load]);

  const markDeleted = React.useCallback(() => {
    setState('not-found');
    setTicket(null);
  }, []);

  return { ticket, setTicket, ticketRef, state, load, markDeleted };
}
