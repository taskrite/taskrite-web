import { useCallback, useEffect, useRef, useState } from 'react';
import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import { getSessionScopeVersion, SESSION_SCOPE_RESET_EVENT } from '@/lib/auth/sessionScope';
import { createCanonicalReactionQueue } from '../utils/reactions/canonicalReactionQueue';
import type { ChatMessage, MessageReaction } from '../types';

export function useCanonicalReactions(options: {
  scope: string;
  identity: string | null;
  connected: boolean;
  username: string;
  messages: ChatMessage[];
  update: (identity: string | null, updater: (messages: ChatMessage[]) => ChatMessage[]) => void;
  denied: () => void;
}) {
  const latest = useRef(options);
  latest.current = options;
  const [session, setSession] = useState(getSessionScopeVersion);
  const queue = useRef<ReturnType<typeof createCanonicalReactionQueue<MessageReaction[]>> | null>(null);
  const invalidations = useRef(0);
  const deferred = useRef(new Set<string>());
  const disconnected = useRef(false);
  useEffect(() => {
    const reset = () => {
      queue.current?.dispose();
      setSession(getSessionScopeVersion());
    };
    window.addEventListener(SESSION_SCOPE_RESET_EVENT, reset);
    return () => window.removeEventListener(SESSION_SCOPE_RESET_EVENT, reset);
  }, []);
  useEffect(() => {
    deferred.current.clear();
    const identity = options.identity,
      epoch = getSessionScopeVersion();
    if (!options.connected) {
      disconnected.current = true;
      return;
    }
    if (!identity) return;
    const current = createCanonicalReactionQueue<MessageReaction[]>({
      load: async (id, signal) => {
        const response = await authFetch(`${API_URLS.baseurl}/api/chat/message-reactions/${id}`, { signal });
        if (!response.ok) throw Object.assign(new Error('Reaction snapshot unavailable'), { status: response.status });
        const rows = await response.json();
        if (!Array.isArray(rows)) throw new Error('Invalid reaction snapshot');
        return (rows as Array<{ emoji: unknown; users?: Array<{ username: unknown }> }>).map(row => {
          const users: string[] = Array.from(new Set<string>((row.users ?? []).map(user => String(user.username))));
          return { emoji: String(row.emoji), users, count: users.length, hasReacted: users.includes(options.username) };
        });
      },
      apply: (id, reactions) => {
        if (getSessionScopeVersion() !== epoch) return;
        latest.current.update(identity, messages => {
          const index = messages.findIndex(message => message.id === id);
          if (index < 0 || JSON.stringify(messages[index].reactions ?? []) === JSON.stringify(reactions))
            return messages;
          const next = [...messages];
          next[index] = { ...messages[index], reactions };
          return next;
        });
      },
      denied: () => latest.current.denied(),
    });
    queue.current = current;
    if (disconnected.current) {
      latest.current.messages.forEach(message => {
        if (/^[1-9]\d*$/.test(message.id)) current.invalidate(message.id);
      });
      disconnected.current = false;
    }
    return () => {
      current.dispose();
      if (queue.current === current) queue.current = null;
    };
  }, [options.scope, options.identity, options.connected, options.username, session]);
  const invalidate = useCallback((id: string) => {
    if (!/^[1-9]\d*$/.test(id)) return;
    invalidations.current++;
    if (latest.current.messages.some(message => message.id === id)) queue.current?.invalidate(id);
    else if (deferred.current.size < 256) deferred.current.add(id);
  }, []);
  useEffect(() => {
    for (const message of options.messages)
      if (deferred.current.delete(message.id)) queue.current?.invalidate(message.id);
  }, [options.messages]);
  const checkpoint = useCallback(() => invalidations.current, []);
  const snapshotLoaded = useCallback(
    (startedAt: number, messages: ChatMessage[]) => {
      // An event during a page read may make that page stale. Reconcile only its loaded IDs.
      if (startedAt !== invalidations.current) messages.forEach(message => invalidate(message.id));
    },
    [invalidate],
  );
  return { invalidate, checkpoint, snapshotLoaded };
}
