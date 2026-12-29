import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useLatestRequest, type useWorkspaceAsyncScope } from '@/hooks/useAsyncScope';
import { useDebounce } from '@/hooks/useDebounce';
import { getApiErrorMessage } from '@/lib/api/apiErrors';
import { buildSupportTicketQueueQuery, fetchSupportTicketQueue, type TicketQueueResult } from '../api/supportTicketApi';
import { SUPPORT_QUEUE_PAGE_SIZE } from '../constants';
import type { SupportTicketStatus, TicketScope, TicketSortKey } from '../types';

const SEARCH_DEBOUNCE_MS = 250;
const EMPTY_QUEUE: TicketQueueResult = { tickets: [], summary: null, totalCount: 0, totalCountKnown: false };

export type QueueFilters = {
  activeTab: TicketScope;
  searchTerm: string;
  filterStatuses: SupportTicketStatus[];
  filterPriority: string;
  queueSort: TicketSortKey;
  queuePage: number;
};

/** One page of the ticket queue. The API filters and orders the whole authorized queue before paging it. */
export function useSupportTicketQueue(
  productId: number | null,
  scope: ReturnType<typeof useWorkspaceAsyncScope>,
  { activeTab, searchTerm, filterStatuses, filterPriority, queueSort, queuePage }: QueueFilters,
  getDepartmentNameById: (departmentId?: number | null, fallback?: string) => string,
) {
  const { locale } = useI18n();
  const { begin, cancel } = useLatestRequest(scope);
  const [queue, setQueue] = React.useState(EMPTY_QUEUE);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [heldChangeCount, setHeldChangeCount] = React.useState(0);
  const heldChanges = React.useRef(new Set<number>());
  const debouncedSearch = useDebounce(searchTerm, SEARCH_DEBOUNCE_MS);

  const buildQuery = React.useCallback(
    () =>
      buildSupportTicketQueueQuery({
        page: queuePage,
        pageSize: SUPPORT_QUEUE_PAGE_SIZE,
        scope: activeTab,
        statuses: filterStatuses,
        priority: filterPriority,
        search: debouncedSearch,
        sort: queueSort,
      }),
    [queuePage, activeTab, filterStatuses, filterPriority, debouncedSearch, queueSort],
  );

  const fetchTickets = React.useCallback(async () => {
    if (!productId) return;
    const request = begin();
    heldChanges.current.clear();
    setHeldChangeCount(0);
    setLoading(true);
    setError(null);
    try {
      const result = await fetchSupportTicketQueue(productId, buildQuery(), getDepartmentNameById, request.signal);
      if (request.isCurrent()) setQueue(result);
    } catch (requestError) {
      if (!request.isCurrent()) return;
      console.error('Error fetching tickets:', requestError);
      setQueue(EMPTY_QUEUE);
      setError(getApiErrorMessage(requestError, { locale, operation: 'support.manage' }));
    } finally {
      if (request.isCurrent()) setLoading(false);
    }
  }, [productId, begin, buildQuery, getDepartmentNameById, locale]);
  const latestFetchTickets = React.useRef(fetchTickets);
  latestFetchTickets.current = fetchTickets;

  // Only a new workspace or query reloads the queue; late department names or a language switch do not.
  React.useLayoutEffect(() => {
    cancel();
    setQueue(EMPTY_QUEUE);
    setLoading(true);
  }, [scope.key, buildQuery, cancel]);
  React.useEffect(() => {
    void latestFetchTickets.current();
  }, [scope.key, buildQuery]);

  /** Counts a realtime change without touching the rows. A change without a ticket id gets its own entry. */
  const holdChange = React.useCallback((ticketId: number | null) => {
    heldChanges.current.add(ticketId ?? -heldChanges.current.size - 1);
    setHeldChangeCount(heldChanges.current.size);
  }, []);

  return { ...queue, loading, error, heldChangeCount, holdChange, fetchTickets };
}
