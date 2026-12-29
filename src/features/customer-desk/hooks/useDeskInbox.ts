import React from 'react';
import { useLatestRequest } from '@/hooks/useAsyncScope';
import { useDebounce } from '@/hooks/useDebounce';
import { fetchCustomerDeskSummary, fetchCustomerDeskTickets } from '../api/customerTicketing';
import type {
  CustomerDeskSort,
  CustomerDeskSummary,
  CustomerDeskTicketListItem,
  CustomerDeskView,
  CustomerTicketPriority,
} from '../types';
import type { DeskContext } from './useDeskNotices';

const PAGE_SIZE = 50;
/** A quiet refresh reloads what is on screen, up to this many tickets. */
const MAX_REFRESH_SIZE = 100;
const SEARCH_DELAY_MS = 300;

/** Ticket list of the inbox with its filters, and the counts per view. */
export function useDeskInbox({ productId, scope, notices }: DeskContext, initialView: CustomerDeskView) {
  const { notifyError } = notices;
  const listRequests = useLatestRequest(scope);
  const summaryRequests = useLatestRequest(scope);
  const [view, setView] = React.useState(initialView);
  const [search, setSearch] = React.useState('');
  const debouncedSearch = useDebounce(search, SEARCH_DELAY_MS);
  const [priority, setPriority] = React.useState<CustomerTicketPriority | ''>('');
  const [sort, setSort] = React.useState<CustomerDeskSort>('recent');
  const [customerFilter, setCustomerFilter] = React.useState<{ id: number; name: string } | null>(null);

  const [items, setItems] = React.useState<CustomerDeskTicketListItem[]>([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [loading, setLoading] = React.useState(true);
  const [failed, setFailed] = React.useState(false);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [summary, setSummary] = React.useState<CustomerDeskSummary | null>(null);

  React.useLayoutEffect(() => {
    setItems([]);
    setTotal(0);
    setPage(1);
    setLoading(scope.enabled);
    setFailed(false);
    setSummary(null);
    setCustomerFilter(null);
  }, [scope.key, scope.enabled]);

  const query = React.useMemo(
    () => ({ view, search: debouncedSearch, priority, sort, customerId: customerFilter?.id ?? null }),
    [view, debouncedSearch, priority, sort, customerFilter],
  );

  const loadSummary = React.useCallback(async () => {
    if (!productId || !scope.enabled) return;
    const request = summaryRequests.begin();
    try {
      const data = await fetchCustomerDeskSummary(productId, request.signal);
      if (request.isCurrent()) setSummary(data);
    } catch {
      // Counts are decorative; the list surfaces real failures.
    }
  }, [productId, scope.enabled, summaryRequests]);

  const loadList = async (mode: 'replace' | 'append' | 'silent') => {
    if (!productId || !scope.enabled) return;
    const request = listRequests.begin();
    const nextPage = mode === 'append' ? page + 1 : 1;
    const pageSize = mode === 'silent' ? Math.min(MAX_REFRESH_SIZE, Math.max(PAGE_SIZE, items.length)) : PAGE_SIZE;
    if (mode === 'replace') {
      setLoading(true);
      setFailed(false);
    }
    if (mode === 'append') setLoadingMore(true);
    try {
      const data = await fetchCustomerDeskTickets(productId, { ...query, page: nextPage, pageSize }, request.signal);
      if (!request.isCurrent()) return;
      setItems(current =>
        mode === 'append'
          ? [...current, ...data.items.filter(item => !current.some(existing => existing.id === item.id))]
          : data.items,
      );
      setTotal(data.total);
      if (mode !== 'silent') setPage(nextPage);
      setFailed(false);
    } catch (error) {
      if (!request.isCurrent()) return;
      if (mode === 'replace') {
        setFailed(true);
        notifyError(error);
      }
    } finally {
      if (request.isCurrent()) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  };

  // Initial and filter-driven loading. loadList is left out on purpose: it changes with every page.
  const loadListRef = React.useRef(loadList);
  loadListRef.current = loadList;
  React.useEffect(() => {
    void loadListRef.current('replace');
    return listRequests.cancel;
  }, [query, scope.key, scope.enabled, productId, listRequests]);

  React.useEffect(() => {
    void loadSummary();
    return summaryRequests.cancel;
  }, [loadSummary, summaryRequests]);

  const patchItem = React.useCallback((ticketId: number, patch: Partial<CustomerDeskTicketListItem>) => {
    setItems(current => current.map(item => (item.id === ticketId ? { ...item, ...patch } : item)));
  }, []);

  return {
    view,
    setView,
    search,
    setSearch,
    priority,
    setPriority,
    sort,
    setSort,
    customerFilter,
    setCustomerFilter,
    items,
    total,
    loading,
    failed,
    loadingMore,
    summary,
    loadSummary,
    loadList,
    patchItem,
  };
}
