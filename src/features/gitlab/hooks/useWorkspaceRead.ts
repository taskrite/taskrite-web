import React from 'react';
import { authFetch } from '@/lib/api/apiClient';

/** In-flight coalescing only. No permission cache or delayed revoke semantics. */
export function useWorkspaceRead() {
  const pending = React.useRef(
    new Map<string, { url: string; controller: AbortController; promise: Promise<Response> }>(),
  );
  React.useEffect(() => {
    const requests = pending.current;
    return () => {
      requests.forEach(request => request.controller.abort());
      requests.clear();
    };
  }, []);
  return React.useCallback(async (url: string, channel: string) => {
    const existing = pending.current.get(channel);
    if (existing?.url === url) {
      const response = await existing.promise;
      if (existing.controller.signal.aborted) throw new DOMException('Aborted', 'AbortError');
      return response.clone();
    }
    existing?.controller.abort();
    const controller = new AbortController();
    const request = { url, controller, promise: authFetch(url, { signal: controller.signal }) };
    pending.current.set(channel, request);
    try {
      const response = await request.promise;
      if (controller.signal.aborted) throw new DOMException('Aborted', 'AbortError');
      return response.clone();
    } finally {
      if (pending.current.get(channel) === request) pending.current.delete(channel);
    }
  }, []);
}
