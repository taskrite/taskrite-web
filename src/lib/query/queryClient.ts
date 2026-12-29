import { QueryClient } from '@tanstack/react-query';

/**
 * The single server-state cache for the app. New data fetching goes through
 * React Query (see src/lib/query/README.md) instead of useEffect + useState.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 30_000,
    },
  },
});

let cacheOwner: number | null = null;

/** Drops every cached response, e.g. on logout or session expiry, so the next user never sees it. */
export function resetQueryCache(client: QueryClient = queryClient): void {
  cacheOwner = null;
  void client.cancelQueries();
  client.clear();
}

/** Ties the cache to the signed-in user; switching users (same tab, other tab sync) empties it first. */
export function bindQueryCacheToUser(userId: number, client: QueryClient = queryClient): void {
  if (cacheOwner !== null && cacheOwner !== userId) {
    void client.cancelQueries();
    client.clear();
  }
  cacheOwner = userId;
}
