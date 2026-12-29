import { API_BASE_URL } from '@/config/apiConfig';
import { getAccessToken } from '@/lib/api/apiClient';

export interface GroupCallLifecycle {
  remember(callId: string, joinId: string): void;
  release(): void;
  recover(): Promise<void>;
}
interface CleanupRecord {
  callId: string;
  connectionId: string;
  joinId: string;
  pending: boolean;
}

// This ticket can only leave one authenticated user's exact old membership.
// Ownership tokens, TURN credentials and media are never persisted.
export function createGroupCallLifecycle(
  userId: number,
  accountId: number,
  productId: number,
  connectionId: () => string | null,
): GroupCallLifecycle {
  const key = `taskrite:group-call-cleanup:${userId}:${accountId}:${productId}`;
  let current: CleanupRecord | null = null;
  let recovery: Promise<void> | null = null;
  const read = (): CleanupRecord | null => {
    try {
      const value = JSON.parse(sessionStorage.getItem(key) ?? 'null');
      return value &&
        ['callId', 'connectionId', 'joinId'].every(
          k => typeof value[k] === 'string' && value[k].length > 0 && value[k].length <= 128,
        )
        ? value
        : null;
    } catch {
      return null;
    }
  };
  const release = async (record: CleanupRecord, keepalive: boolean) => {
    const token = getAccessToken();
    if (!token) throw new Error('Authenticated cleanup required');
    const controller = keepalive ? null : new AbortController();
    const timeout = controller ? setTimeout(() => controller.abort(), 5000) : null;
    let response: Response;
    try {
      response = await fetch(`${API_BASE_URL}/api/calls/${encodeURIComponent(record.callId)}/leave`, {
        method: 'POST',
        keepalive,
        cache: 'no-store',
        credentials: 'omit',
        ...(controller ? { signal: controller.signal } : {}),
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ connectionId: record.connectionId, joinId: record.joinId }),
      });
    } finally {
      if (timeout !== null) clearTimeout(timeout);
    }
    if (!response.ok) throw new Error('Group cleanup unavailable');
    try {
      const saved = read();
      if (
        saved?.callId === record.callId &&
        saved.joinId === record.joinId &&
        saved.connectionId === record.connectionId
      )
        sessionStorage.removeItem(key);
    } catch {
      /* Storage can be unavailable; the server lease still applies. */
    }
  };
  return {
    remember(callId, joinId) {
      const id = connectionId();
      if (!id) return;
      current = { callId, joinId, connectionId: id, pending: false };
      try {
        sessionStorage.setItem(key, JSON.stringify(current));
      } catch {
        /* Keep the in-memory unload path. */
      }
    },
    release() {
      const record = current ?? read();
      if (record) {
        record.pending = true;
        try {
          sessionStorage.setItem(key, JSON.stringify(record));
        } catch {
          /* Keep the unload request even without storage. */
        }
        void release(record, true).catch(() => {}); // The next page retries before enabling Join.
      }
    },
    async recover() {
      if (recovery) return recovery;
      const record = read();
      if (!record?.pending) return; // A cloned tab must never evict a still-active original tab.
      const request = release(record, false);
      recovery = request;
      try {
        await request;
      } finally {
        if (recovery === request) recovery = null;
      }
    },
  };
}
