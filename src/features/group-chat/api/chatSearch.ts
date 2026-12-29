import { authFetch } from '@/lib/api/apiClient';
import type { ChatSearchResponse } from '../utils/search/chatServerSearch';

/** The answer to a search URL from `buildSearchUrl`, or null when the server refused it. */
export async function fetchChatSearch(url: string, signal: AbortSignal): Promise<ChatSearchResponse | null> {
  const response = await authFetch(url, { signal });
  return response.ok ? response.json() : null;
}
