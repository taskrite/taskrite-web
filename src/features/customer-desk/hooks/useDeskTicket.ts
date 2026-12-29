import React from 'react';
import { useLatestRequest } from '@/hooks/useAsyncScope';
import { fetchCustomerDeskTicket, markCustomerTicketRead } from '../api/customerTicketing';
import type { CustomerDeskTicketDetail } from '../types';
import type { useDeskInbox } from './useDeskInbox';
import type { DeskContext } from './useDeskNotices';

/** The ticket opened next to the list. Opening one marks it as read. */
export function useDeskTicket(
  { productId, scope, notices }: DeskContext,
  { loadSummary, patchItem }: Pick<ReturnType<typeof useDeskInbox>, 'loadSummary' | 'patchItem'>,
) {
  const { notifyError } = notices;
  const requests = useLatestRequest(scope);
  const [selectedId, setSelectedId] = React.useState<number | null>(null);
  const [detail, setDetail] = React.useState<CustomerDeskTicketDetail | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [failed, setFailed] = React.useState(false);

  React.useLayoutEffect(() => {
    setSelectedId(null);
    setDetail(null);
    setFailed(false);
  }, [scope.key, scope.enabled]);

  const load = React.useCallback(
    async (ticketId: number, silent = false) => {
      if (!productId || !scope.enabled) return;
      const request = requests.begin();
      if (!silent) {
        setLoading(true);
        setFailed(false);
      }
      try {
        const data = await fetchCustomerDeskTicket(productId, ticketId, request.signal);
        if (!request.isCurrent()) return;
        setDetail(data);
        setFailed(false);
        if (data.unreadForOperationsCount > 0) {
          patchItem(ticketId, { unreadForOperationsCount: 0 });
          try {
            const read = await markCustomerTicketRead(productId, ticketId);
            if (request.isCurrent()) setDetail(read);
            void loadSummary();
          } catch {
            // Read markers are best effort.
          }
        }
      } catch (error) {
        if (!request.isCurrent()) return;
        if (!silent) {
          setFailed(true);
          setDetail(null);
          notifyError(error);
        }
      } finally {
        if (request.isCurrent()) setLoading(false);
      }
    },
    [loadSummary, notifyError, patchItem, productId, requests, scope.enabled],
  );

  React.useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      requests.cancel();
      return;
    }
    void load(selectedId);
    return requests.cancel;
  }, [selectedId, load, requests]);

  return { selectedId, setSelectedId, detail, setDetail, loading, failed, load };
}
