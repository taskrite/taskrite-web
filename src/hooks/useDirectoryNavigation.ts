import React from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';

export function parseEntityId(value?: string): number | null {
  if (!value || !/^[1-9]\d*$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
}

/** The return URL is built locally; URL input can never select an external destination. */
export function useDirectoryNavigation(directoryPath: string, isDetail: boolean, scope: string, loading: boolean) {
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const search = params.get('q') || '';
  const filter = ['active', 'inactive', 'attention'].includes(params.get('status') || '')
    ? params.get('status')!
    : 'all';
  const page = parseEntityId(params.get('page') || undefined) || 1;
  const rootRef = React.useRef<HTMLDivElement>(null);
  const listRef = React.useRef<HTMLDivElement>(null);
  const restored = React.useRef('');

  const update = React.useCallback(
    (key: string, value: string, resetPage = false) => {
      setParams(
        previous => {
          const next = new URLSearchParams(previous);
          if (!value || value === 'all' || (key === 'page' && value === '1')) next.delete(key);
          else next.set(key, value);
          if (resetPage) next.delete('page');
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );
  const query = new URLSearchParams();
  if (search) query.set('q', search);
  if (filter !== 'all') query.set('status', filter);
  if (page > 1) query.set('page', String(page));
  const queryString = query.toString();
  const suffix = queryString ? `?${queryString}` : '';
  const storageKey = `taskrite:directory:${scope}:${directoryPath}${suffix}`;
  const rememberPosition = () => {
    try {
      sessionStorage.setItem(
        storageKey,
        JSON.stringify({ root: rootRef.current?.scrollTop || 0, list: listRef.current?.scrollTop || 0 }),
      );
    } catch {
      /* Browsers may disable session storage. Navigation still works. */
    }
  };
  React.useLayoutEffect(() => {
    if (isDetail) {
      rootRef.current?.scrollTo?.(0, 0);
      return;
    }
    if (loading || restored.current === `${location.key}:${storageKey}`) return;
    const frame = requestAnimationFrame(() => {
      try {
        const saved = JSON.parse(sessionStorage.getItem(storageKey) || 'null');
        if (saved && rootRef.current) rootRef.current.scrollTop = Math.max(0, Number(saved.root) || 0);
        if (saved && listRef.current) listRef.current.scrollTop = Math.max(0, Number(saved.list) || 0);
      } catch {
        /* Ignore expired or malformed presentation state. */
      }
      restored.current = `${location.key}:${storageKey}`;
    });
    return () => cancelAnimationFrame(frame);
  }, [isDetail, loading, location.key, storageKey]);

  const setSearch = React.useCallback((value: string) => update('q', value, true), [update]);
  const setFilter = React.useCallback((value: string) => update('status', value, true), [update]);
  const setPage = React.useCallback(
    (value: React.SetStateAction<number>) => update('page', String(typeof value === 'function' ? value(page) : value)),
    [page, update],
  );
  const clearFilters = () =>
    setParams(
      previous => {
        const next = new URLSearchParams(previous);
        ['q', 'status', 'page'].forEach(key => next.delete(key));
        return next;
      },
      { replace: true },
    );
  return {
    search,
    filter,
    page,
    rootRef,
    listRef,
    rememberPosition,
    directoryHref: `${directoryPath}${suffix}`,
    detailHref: (path: string) => `${path}${suffix}`,
    setSearch,
    setFilter,
    setPage,
    clearFilters,
  };
}
