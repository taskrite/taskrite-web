import { translateFor } from '@/i18n';
import React from 'react';
import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import { useAsyncScope, useLatestRequest, useWorkspaceAsyncScope } from '@/hooks/useAsyncScope';
import { parseCommitDiff } from '../utils/git/commitDiff';
import type { CommitDiffModalState } from '../types';

/** Own the preview request and modal together so close, new selection and tenant changes fence late responses. */
export function useTaskCommitDiff(
  productId: number | null,
  taskId: number | undefined,
  branchName: string | null | undefined,
  locale: string,
) {
  const workspace = useWorkspaceAsyncScope();
  const scope = useAsyncScope(JSON.stringify([workspace.key, productId, taskId, branchName]));
  const requests = useLatestRequest(scope);
  const [modal, setModal] = React.useState<CommitDiffModalState | null>(null);
  React.useLayoutEffect(() => {
    setModal(null);
  }, [scope.key]);
  const setCommitDiffModal: React.Dispatch<React.SetStateAction<CommitDiffModalState | null>> = React.useCallback(
    value => {
      if (value === null) requests.cancel();
      setModal(value);
    },
    [requests],
  );
  const fetchCommitDiff = React.useCallback(
    async (sha: string) => {
      if (!workspace.enabled || !productId || !taskId || !branchName) return;
      const request = requests.begin();
      setModal({ sha, rawDiff: null, files: [], selectedFileId: null, loading: true, error: null });
      try {
        const response = await authFetch(API_URLS.commitDiff(productId, branchName, sha), { signal: request.signal });
        if (!response.ok) throw new Error('Commit diff unavailable');
        const data = await response.json();
        if (!request.isCurrent()) return;
        const rawDiff = typeof data?.diff === 'string' ? data.diff : JSON.stringify(data, null, 2);
        const files = parseCommitDiff(rawDiff || '');
        setModal({ sha, rawDiff, files, selectedFileId: files[0]?.id ?? null, loading: false, error: null });
      } catch {
        if (!request.isCurrent()) return;
        const message = translateFor(locale.startsWith('tr'), 'ui.useTaskCommitDiff.commitDiffCouldNot');
        setModal({ sha, diff: message, error: message, loading: false });
      }
    },
    [workspace.enabled, productId, taskId, branchName, requests, locale],
  );
  const selectedCommitDiffFile = React.useMemo(
    () => modal?.files?.find(file => file.id === modal.selectedFileId) ?? modal?.files?.[0] ?? null,
    [modal],
  );
  return { commitDiffModal: modal, setCommitDiffModal, fetchCommitDiff, selectedCommitDiffFile };
}
