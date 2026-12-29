import React from 'react';
import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import {
  buildSearchUrl,
  EMPTY_SEARCH_FILTERS,
  type ChatSearchCounts,
  type ChatSearchFilters,
  type ChatSearchResponse,
  type ChatSearchResult,
  type ChatSearchScope,
} from '../utils/search/chatServerSearch';

const DEBOUNCE_MS = 250;
const NO_COUNTS: ChatSearchCounts = { messages: 0, files: 0, tasks: 0 };

type Options = {
  open: boolean;
  groupId: number | null;
  productId: number | null;
  userIdFor: (username: string) => number | null;
};

/** State for the conversation search: query, scope, filters, the server's answer and the selected result. */
export function useChatServerSearch({ open, groupId, productId, userIdFor }: Options) {
  const [query, setQuery] = React.useState('');
  const [scope, setScope] = React.useState<ChatSearchScope>('conversation');
  const [filters, setFilters] = React.useState<ChatSearchFilters>(EMPTY_SEARCH_FILTERS);
  const [results, setResults] = React.useState<ChatSearchResult[]>([]);
  const [counts, setCounts] = React.useState<ChatSearchCounts>(NO_COUNTS);
  const [total, setTotal] = React.useState(0);
  const [loading, setLoading] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [searched, setSearched] = React.useState(false);
  const userIdForRef = React.useRef(userIdFor);
  userIdForRef.current = userIdFor;

  // The conversation scope follows the selected conversation; "all" stays put while you move between results.
  const scopedGroupId = scope === 'conversation' ? groupId : null;
  const url = React.useMemo(
    () =>
      open
        ? buildSearchUrl({
            baseUrl: API_URLS.baseurl,
            query,
            scope,
            groupId: scopedGroupId,
            productId,
            filters,
            userIdFor: name => userIdForRef.current(name),
          })
        : null,
    [open, query, scope, scopedGroupId, productId, filters],
  );

  React.useEffect(() => {
    if (!url) {
      setResults([]);
      setCounts(NO_COUNTS);
      setTotal(0);
      setLoading(false);
      setFailed(false);
      setSearched(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    const timer = window.setTimeout(() => {
      authFetch(url, { signal: controller.signal })
        .then(async response => {
          if (!response.ok) throw new Error(String(response.status));
          const body = (await response.json()) as ChatSearchResponse;
          setResults(body.results ?? []);
          setCounts(body.counts ?? NO_COUNTS);
          setTotal(body.total ?? 0);
          setFailed(false);
          setSearched(true);
          setActiveIndex(0);
        })
        .catch(error => {
          if ((error as { name?: string })?.name === 'AbortError') return;
          setFailed(true);
          setSearched(true);
          setResults([]);
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [url]);

  const reset = React.useCallback(() => {
    setQuery('');
    setScope('conversation');
    setFilters(EMPTY_SEARCH_FILTERS);
    setActiveIndex(0);
  }, []);

  const updateFilters = React.useCallback(
    (patch: Partial<ChatSearchFilters>) => setFilters(current => ({ ...current, ...patch })),
    [],
  );

  return {
    query,
    setQuery,
    scope,
    setScope,
    filters,
    setFilters,
    updateFilters,
    results,
    counts,
    total,
    loading,
    failed,
    searched,
    activeIndex,
    setActiveIndex,
    active: results[Math.min(activeIndex, results.length - 1)] ?? null,
    reset,
  };
}

export type ChatServerSearch = ReturnType<typeof useChatServerSearch>;
