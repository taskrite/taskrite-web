import React from 'react';
import { DEFAULT_FILTERS, toDeliveryQuery, type DeliveryFilters } from '../utils/deliveryFilters';

const SEARCH_DELAY_MS = 250;
const DEFAULT_PAGE_SIZE = 20;

/** Filter bar and paging of the worklist, and the API query they add up to. Every filter change opens page 1. */
export function useDeliveryFilters(scopeKey: string) {
  const [filters, setFilters] = React.useState<DeliveryFilters>(DEFAULT_FILTERS);
  const [appliedSearch, setAppliedSearch] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(DEFAULT_PAGE_SIZE);

  React.useLayoutEffect(() => setPage(1), [scopeKey]);

  const { dueWindowDays, tab, signal, quickView, priority, search } = filters;
  React.useEffect(() => {
    if (search.trim() === appliedSearch) return;
    const timeout = window.setTimeout(() => {
      setAppliedSearch(search.trim());
      setPage(1);
    }, SEARCH_DELAY_MS);
    return () => window.clearTimeout(timeout);
  }, [appliedSearch, search]);

  const changeFilters = (changes: Partial<DeliveryFilters>) => {
    setFilters(current => ({ ...current, ...changes }));
    if (changes.search !== undefined) setAppliedSearch(changes.search.trim());
    setPage(1);
  };

  // Listed one by one: choosing a filter that is already active must not read the list again.
  const query = React.useMemo(
    () => toDeliveryQuery({ dueWindowDays, tab, signal, quickView, priority, search: appliedSearch }, page, pageSize),
    [appliedSearch, dueWindowDays, page, pageSize, priority, quickView, signal, tab],
  );

  return {
    filters,
    query,
    changeFilters,
    clearFilters: () => changeFilters(DEFAULT_FILTERS),
    /** Typing waits for a pause before it is applied. */
    typeSearch: (value: string) => setFilters(current => ({ ...current, search: value })),
    page,
    setPage,
    changePageSize: (size: number) => {
      setPageSize(size);
      setPage(1);
    },
  };
}
