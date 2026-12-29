import React from 'react';
import useDebounce from '@/hooks/useDebounce';
import { AuditAccessDeniedError, fetchAuditLogs } from '../api/auditLogApi';
import type { ProductAuditLogListItem, ProductAuditSummary } from '../types';
import type { AuditLogCopy } from '../utils/auditLogCopy';
import { buildAuditQuery, EMPTY_AUDIT_FILTERS, type AuditFilters } from '../utils/auditLogFilters';

const DEFAULT_PAGE_SIZE = 25;
const SEARCH_DELAY_MS = 300;
const EMPTY_SUMMARY: ProductAuditSummary = {
  totalEvents: 0,
  criticalEvents: 0,
  failedEvents: 0,
  uniqueActors: 0,
  lastEventAt: null,
};

/** Filtered, paged event list. `departmentId` is undefined while the department is not known. */
export function useAuditLogList({
  productId,
  departmentId,
  scopeKey,
  copy: { loadError, permissionDenied },
  onAccessDenied,
}: {
  productId: number;
  departmentId: number | null | undefined;
  scopeKey: string;
  copy: Pick<AuditLogCopy, 'loadError' | 'permissionDenied'>;
  onAccessDenied: () => void;
}) {
  const [filters, setFilters] = React.useState<AuditFilters>(EMPTY_AUDIT_FILTERS);
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(DEFAULT_PAGE_SIZE);
  const [items, setItems] = React.useState<ProductAuditLogListItem[]>([]);
  const [summary, setSummary] = React.useState<ProductAuditSummary>(EMPTY_SUMMARY);
  const [totalPages, setTotalPages] = React.useState(1);
  const [totalCount, setTotalCount] = React.useState(0);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [refreshVersion, setRefreshVersion] = React.useState(0);
  const debouncedSearch = useDebounce(filters.search, SEARCH_DELAY_MS);
  const query = React.useMemo(
    () => buildAuditQuery(filters, debouncedSearch, page, pageSize),
    [debouncedSearch, filters, page, pageSize],
  );

  const clearTotals = React.useCallback(() => {
    setSummary(EMPTY_SUMMARY);
    setTotalPages(1);
    setTotalCount(0);
  }, []);

  React.useLayoutEffect(() => {
    setItems([]);
    clearTotals();
    setPage(1);
  }, [scopeKey, clearTotals]);

  React.useEffect(() => {
    setPage(1);
  }, [
    debouncedSearch,
    filters.action,
    filters.entityType,
    filters.severity,
    filters.isSuccess,
    filters.dateFrom,
    filters.dateTo,
    filters.sortDirection,
    pageSize,
  ]);

  React.useEffect(() => {
    let cancelled = false;
    // The typed search is not the requested one yet: show the loading state, not the old matches.
    if (filters.search !== debouncedSearch) {
      setItems([]);
      setLoading(true);
      return;
    }

    async function load() {
      if (departmentId === undefined) {
        setItems([]);
        clearTotals();
        return;
      }

      setLoading(true);
      setError(null);
      setItems([]);

      try {
        const data = await fetchAuditLogs({ productId, departmentId }, query);
        if (cancelled) return;

        const nextTotalCount = data.totalCount ?? 0;
        const nextPageSize = Math.max(1, data.pageSize ?? pageSize);
        const fallbackTotalPages = Math.ceil(nextTotalCount / nextPageSize) || 1;

        setItems(data.items ?? []);
        setSummary(data.summary ?? EMPTY_SUMMARY);
        setTotalPages(Math.max(1, data.totalPages ?? fallbackTotalPages));
        setTotalCount(nextTotalCount);
      } catch (failure) {
        if (cancelled) return;
        const denied = failure instanceof AuditAccessDeniedError;
        setError(denied ? permissionDenied : loadError);
        if (denied) {
          onAccessDenied();
          clearTotals();
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [
    loadError,
    permissionDenied,
    debouncedSearch,
    departmentId,
    filters.search,
    pageSize,
    productId,
    query,
    refreshVersion,
    scopeKey,
    onAccessDenied,
    clearTotals,
  ]);

  return {
    filters,
    changeFilters: (changes: Partial<AuditFilters>) => setFilters(current => ({ ...current, ...changes })),
    clearFilters: () => setFilters(EMPTY_AUDIT_FILTERS),
    items,
    summary,
    loading,
    error,
    refresh: () => setRefreshVersion(value => value + 1),
    page,
    setPage,
    pageSize,
    setPageSize,
    totalPages,
    totalCount,
  };
}
