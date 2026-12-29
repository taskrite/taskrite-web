import React from 'react';
import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import { ApiError, ensureApiSuccess } from '@/lib/api/apiErrors';
import { useAsyncScope, useLatestRequest, useWorkspaceAsyncScope } from '@/hooks/useAsyncScope';
import type { ConversationSharedItemsResponse } from '../types';
const empty = (): ConversationSharedItemsResponse => ({ tasks: [], tickets: [] });

export function useConversationSharedItems(
  productId: number | undefined,
  groupId: number | undefined,
  fallback: (id: number, signal?: AbortSignal) => Promise<ConversationSharedItemsResponse>,
  revision = '',
  authorized = true,
) {
  const workspace = useWorkspaceAsyncScope(),
    scope = useAsyncScope(JSON.stringify([workspace.key, productId, groupId, revision, authorized]));
  const requests = useLatestRequest(scope),
    fallbackRef = React.useRef(fallback),
    failed = React.useRef(new Map<number, number>());
  const active = React.useRef<{ key: string; id: number; promise: Promise<ConversationSharedItemsResponse> } | null>(
    null,
  );
  fallbackRef.current = fallback;
  const [items, setItems] = React.useState(empty),
    [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<unknown>(null);
  React.useLayoutEffect(() => {
    failed.current.clear();
  }, [workspace.key, productId]);
  React.useLayoutEffect(() => {
    active.current = null;
    setItems(empty());
    setLoading(false);
    setError(null);
  }, [scope.key]);
  const performLoad = React.useCallback(
    async (id: number) => {
      if (!authorized || !workspace.enabled || !productId || !groupId || id !== groupId) return empty();
      const request = requests.begin();
      setLoading(true);
      setError(null);
      const fromHistory = fallbackRef.current;
      let usedFallback = false;
      try {
        let next: ConversationSharedItemsResponse;
        if ((failed.current.get(id) ?? 0) > Date.now()) {
          usedFallback = true;
          next = await fromHistory(id, request.signal);
        } else {
          failed.current.delete(id);
          const response = await authFetch(API_URLS.chatConversationSharedItems(id), {
            signal: request.signal,
            cache: 'no-store',
          });
          if (!request.isCurrent()) return empty();
          if (response.status >= 500) {
            // Endpoint-health hints expire; no conversation data is cached.
            if (failed.current.size >= 64) failed.current.delete(failed.current.keys().next().value!);
            failed.current.set(id, Date.now() + 30_000);
          }
          await ensureApiSuccess(response, 'message.send');
          const data = await response.json();
          next = {
            tasks: Array.isArray(data?.tasks) ? data.tasks : [],
            tickets: Array.isArray(data?.tickets) ? data.tickets : [],
          };
        }
        if (!request.isCurrent()) return empty();
        setItems(next);
        return next;
      } catch (error) {
        if (!request.isCurrent()) return empty();
        // A resource denial must never turn into a history-read fallback.
        if (
          (error instanceof ApiError && [401, 403, 404].includes(error.status)) ||
          (error instanceof Error && error.name === 'AbortError')
        ) {
          failed.current.delete(id);
          setItems(empty());
          if (!(error instanceof Error && error.name === 'AbortError')) setError(error);
          return empty();
        }
        if (usedFallback) {
          setItems(empty());
          setError(error);
          return empty();
        }
        try {
          const next = await fromHistory(id, request.signal);
          if (request.isCurrent()) {
            setItems(next);
            return next;
          }
        } catch (failure) {
          if (request.isCurrent()) {
            if (failure instanceof ApiError && [401, 403, 404].includes(failure.status)) failed.current.delete(id);
            setItems(empty());
            setError(failure);
          }
        }
        return empty();
      } finally {
        if (request.isCurrent()) setLoading(false);
      }
    },
    [authorized, workspace.enabled, productId, groupId, requests],
  );
  const load = React.useCallback(
    (id: number) => {
      if (!workspace.enabled || !productId || !groupId || id !== groupId || !scope.capture()())
        return Promise.resolve(empty());
      if (active.current?.key === scope.key && active.current.id === id) return active.current.promise;
      const promise = performLoad(id).finally(() => {
        if (active.current?.promise === promise) active.current = null;
      });
      active.current = { key: scope.key, id, promise };
      return promise;
    },
    [scope, performLoad, workspace.enabled, productId, groupId],
  );
  return { items: authorized ? items : empty(), setItems, loading, load, error };
}
