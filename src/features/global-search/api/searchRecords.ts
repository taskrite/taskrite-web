import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import { normalizeSearchResults, type SearchRecordType, type SearchResult } from '../utils/searchResults';

/** All sources together; keeps the list short enough to scan. */
const MAX_RESULTS = 18;

/** Searches tasks, tickets and to-dos. A source that fails is counted instead of hiding the others' results. */
export async function searchRecords({
  productId,
  query,
  locale,
  signal,
}: {
  productId: number;
  query: string;
  locale: string;
  signal: AbortSignal;
}): Promise<{ results: SearchResult[]; failureCount: number }> {
  const term = encodeURIComponent(query.trim());
  const sources: Array<{ type: SearchRecordType; url: string }> = [
    { type: 'task', url: `${API_URLS.tasks}/search?productId=${productId}&query=${term}&limit=8` },
    { type: 'ticket', url: `${API_URLS.supportTicketsAll(productId)}?page=1&pageSize=100&search=${term}` },
    { type: 'todo', url: `${API_URLS.todos}?search=${term}&limit=6` },
  ];
  const responses = await Promise.allSettled(
    sources.map(async ({ type, url }) => {
      const response = await authFetch(url, { signal });
      if (!response.ok) throw new Error('Search source unavailable');
      return normalizeSearchResults(type, await response.json(), query, locale);
    }),
  );
  return {
    results: responses
      .flatMap(response => (response.status === 'fulfilled' ? response.value : []))
      .slice(0, MAX_RESULTS),
    failureCount: responses.filter(response => response.status === 'rejected').length,
  };
}
