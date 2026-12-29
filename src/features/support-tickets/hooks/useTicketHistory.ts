import React from 'react';
import { fetchSupportTicketHistory } from '../api/supportTicketApi';
import type { TicketHistoryEntry } from '../types';

export function useTicketHistory(productId: number | null) {
  const [entries, setEntries] = React.useState<TicketHistoryEntry[]>([]);
  const [loading, setLoading] = React.useState(false);

  const load = React.useCallback(
    async (ticketId: number, isCurrent: () => boolean = () => true) => {
      if (!productId || !isCurrent()) return;
      try {
        setLoading(true);
        const history = await fetchSupportTicketHistory(productId, ticketId);
        if (isCurrent()) setEntries(history);
      } catch (error) {
        if (isCurrent()) console.error('Error fetching ticket history', error);
      } finally {
        if (isCurrent()) setLoading(false);
      }
    },
    [productId],
  );
  const clear = React.useCallback(() => setEntries([]), []);

  return { entries, loading, load, clear };
}
