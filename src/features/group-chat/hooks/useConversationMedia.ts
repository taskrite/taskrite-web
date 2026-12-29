import React from 'react';
import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import { ensureApiSuccess } from '@/lib/api/apiErrors';
import { useAsyncScope, useLatestRequest, useWorkspaceAsyncScope } from '@/hooks/useAsyncScope';
import type { CdnFile } from '../types';

export function useConversationMedia(
  productId: number | undefined,
  groupId: number | undefined,
  revision = '',
  authorized = true,
) {
  const workspace = useWorkspaceAsyncScope();
  const scope = useAsyncScope(JSON.stringify([workspace.key, productId, groupId, revision, authorized]));
  const requests = useLatestRequest(scope);
  const [files, setFiles] = React.useState<CdnFile[]>([]);
  React.useLayoutEffect(() => {
    setFiles([]);
  }, [scope.key]);
  const load = React.useCallback(
    async (requestedGroupId: number) => {
      if (!authorized || !workspace.enabled || !productId || !groupId || requestedGroupId !== groupId) return [];
      const request = requests.begin();
      try {
        const response = await authFetch(API_URLS.cdnFiles(productId, 'chat', groupId), {
          signal: request.signal,
          cache: 'no-store',
        });
        await ensureApiSuccess(response, 'message.send');
        const data = await response.json();
        if (!request.isCurrent()) return [];
        const next = Array.isArray(data) ? data : data ? [data] : [];
        setFiles(next);
        return next;
      } catch {
        if (request.isCurrent()) setFiles([]);
        return [];
      }
    },
    [authorized, workspace.enabled, productId, groupId, requests],
  );
  return { files: authorized ? files : [], setFiles, load };
}
