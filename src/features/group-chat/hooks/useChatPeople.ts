import { useCallback, useEffect, useState } from 'react';
import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import type { ChatUserSummary } from '../types';
import { toChatUser } from './logic/chatPayloads';

/** Everyone in the workspace the current user can chat with. `revision` changes when access rights do. */
export function useChatPeople(productId: number | undefined, username: string, revision: number) {
  const [people, setPeople] = useState<ChatUserSummary[]>([]);

  useEffect(() => {
    if (!productId) return;
    const controller = new AbortController();
    const show = (next: ChatUserSummary[]) => {
      if (!controller.signal.aborted) setPeople(next);
    };
    authFetch(API_URLS.chatAllUsers(productId), { signal: controller.signal })
      .then(response => (response.ok ? response.json() : []))
      .then(data =>
        show(Array.isArray(data) ? data.map(toChatUser).filter(person => person.username !== username) : []),
      )
      .catch(() => show([]));
    return () => controller.abort();
  }, [productId, username, revision]);

  const clear = useCallback(() => setPeople([]), []);
  useEffect(() => clear(), [productId, clear]);

  return { people, clear };
}
