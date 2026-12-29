import { useCallback, useEffect, useState } from 'react';
import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import type { ChatGroup } from '../types';

export type PollSummary = { id: number; question: string; createdBy: string; createdAt: string; totalVotes: number };

/** Recent polls of the selected group. Direct conversations have none. */
export function useGroupPolls(selectedGroup: ChatGroup | null, productId: number | undefined) {
  const [polls, setPolls] = useState<PollSummary[]>([]);
  const groupId = selectedGroup?.id ?? null;
  const isGroup = Boolean(selectedGroup?.isGroup);

  useEffect(() => {
    if (!groupId || !isGroup) {
      setPolls([]);
      return;
    }
    if (!productId) return;
    authFetch(API_URLS.chatPolls(groupId))
      .then(response => (response.ok ? response.json() : []))
      .then(data => setPolls(Array.isArray(data) ? data : []))
      .catch(() => setPolls([]));
  }, [groupId, isGroup, productId]);

  const addPoll = useCallback((poll: PollSummary) => {
    setPolls(current => (current.some(known => known.id === poll.id) ? current : [poll, ...current]));
  }, []);

  return { polls, addPoll };
}
