import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { fetchCustomerDeskTicketByKey } from '../api/customerTicketing';
import { deskTicketKey } from '../utils/ticketLinks';
import type { DeskContext } from './useDeskNotices';

/** Keeps `?ticket=` (shareable links, notifications) in step with the opened ticket, in both directions. */
export function useDeskTicketParam(
  { productId, scope, notices }: DeskContext,
  ticketParam: string | null,
  onResolved: (ticketId: number) => void,
) {
  const { notifyError } = notices;
  const [, setSearchParams] = useSearchParams();
  /** The key that is already open or being looked up, so that our own URL changes are not resolved again. */
  const resolvedKey = React.useRef<string | null>(null);
  const latestOnResolved = React.useRef(onResolved);
  latestOnResolved.current = onResolved;

  React.useLayoutEffect(() => {
    resolvedKey.current = null;
  }, [scope.key, scope.enabled]);

  const writeParam = React.useCallback(
    (key: string | null) =>
      setSearchParams(
        current => {
          const next = new URLSearchParams(current);
          if (key) next.set('ticket', key);
          else next.delete('ticket');
          return next;
        },
        { replace: true },
      ),
    [setSearchParams],
  );

  React.useEffect(() => {
    if (!ticketParam || !productId || !scope.enabled || resolvedKey.current === ticketParam) return;
    resolvedKey.current = ticketParam;
    const ownsScope = scope.capture();
    fetchCustomerDeskTicketByKey(productId, ticketParam)
      .then(ticket => {
        if (ownsScope()) latestOnResolved.current(ticket.id);
      })
      .catch(error => {
        if (!ownsScope()) return;
        notifyError(error);
        writeParam(null);
      });
  }, [notifyError, productId, scope, ticketParam, writeParam]);

  /** Call when the user opens or closes a ticket. */
  return (ticket: { id: number; reference?: string | null } | null) => {
    const key = ticket ? deskTicketKey(ticket) : null;
    resolvedKey.current = key;
    writeParam(key);
  };
}
