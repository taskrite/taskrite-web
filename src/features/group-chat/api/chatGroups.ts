import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import type { ChatGroup } from '../types';

/** The product's conversations the user may see right now. Any failure means "none", so callers fail closed. */
export async function fetchAuthorizedGroups(productId: number): Promise<ChatGroup[]> {
  try {
    const response = await authFetch(API_URLS.chatGroups(productId));
    if (!response.ok) return [];
    const groups = await response.json();
    return Array.isArray(groups) ? groups.filter(group => group && Number.isSafeInteger(Number(group.id))) : [];
  } catch {
    return [];
  }
}
