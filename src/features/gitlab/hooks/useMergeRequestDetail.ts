import React from 'react';
import { translate } from '@/i18n';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { useLatestRequest, type useAsyncScope } from '@/hooks/useAsyncScope';
import { isAbortError } from '@/lib/api/errorShape';
import {
  assertOk,
  fetchMergeRequestDetail,
  fetchMergeRequestForAction,
  postMergeRequestAction,
  type CoalescedRead,
  type MergeRequestAction,
} from '../api/gitLabApi';
import { parseMergeRequestChanges } from '../utils/mergeRequestDiff';
import { gitLabErrorMessage, isAccessDenied, isMergeReady } from '../utils/workspaceModel';
import type { MergeRequestDetailTab, MergeRequestItem } from '../types';

type UseMergeRequestDetailOptions = {
  productId: number | null;
  read: CoalescedRead;
  routeScope: ReturnType<typeof useAsyncScope>;
  mergeRequest: MergeRequestItem | null;
  setMergeRequest: (item: MergeRequestItem | null) => void;
  canReview: boolean;
  canClose: boolean;
  canMerge: boolean;
  /** Refreshes the list after an action changed the merge request. */
  reloadList: (selection: Pick<MergeRequestItem, 'configId' | 'iid'>) => Promise<void>;
};

const ACTION_SUCCESS_KEYS: Record<MergeRequestAction, string> = {
  approve: 'ui.gitLabWorkspace.mergeRequestApproved',
  reject: 'ui.gitLabWorkspace.mergeRequestRejected',
  merge: 'ui.gitLabWorkspace.mergeRequestMerged',
};

/** The opened merge request: its detail, the visible tab and file, and approve, reject and merge. */
export function useMergeRequestDetail({
  productId,
  read,
  routeScope,
  mergeRequest,
  setMergeRequest,
  canReview,
  canClose,
  canMerge,
  reloadList,
}: UseMergeRequestDetailOptions) {
  const { locale, t } = useI18n();
  const { addNotification } = useNotification();
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [tab, setTab] = React.useState<MergeRequestDetailTab>('overview');
  const [selectedFileId, setSelectedFileId] = React.useState<string | null>(null);
  const [runningAction, setRunningAction] = React.useState<MergeRequestAction | null>(null);
  const detailRequest = useLatestRequest(routeScope);
  const configId = mergeRequest?.configId;
  const iid = mergeRequest?.iid;

  const loadDetail = React.useCallback(
    async (target: Pick<MergeRequestItem, 'configId' | 'iid'>) => {
      if (!productId) return;
      const request = detailRequest.begin();
      setLoading(true);
      setError(null);
      try {
        const detail = await fetchMergeRequestDetail(productId, target, request.signal);
        if (detail && request.isCurrent()) setMergeRequest(detail);
      } catch (failure: unknown) {
        if (!request.isCurrent() || isAbortError(failure)) return;
        if (isAccessDenied(failure)) setMergeRequest(null);
        const fallback = translate(locale, 'ui.gitLabWorkspace.mergeRequestDetailCould');
        const message = gitLabErrorMessage(failure, locale, fallback);
        setError(message);
        addNotification(message, 'error');
      } finally {
        if (request.isCurrent()) setLoading(false);
      }
    },
    [productId, detailRequest, setMergeRequest, addNotification, locale],
  );

  React.useEffect(() => {
    if (!configId || !iid) return;
    void loadDetail({ configId, iid });
  }, [loadDetail, configId, iid]);

  React.useEffect(() => {
    setTab('overview');
    setSelectedFileId(null);
  }, [configId, iid]);

  const changes = mergeRequest?.changes;
  const files = React.useMemo(() => parseMergeRequestChanges(changes), [changes]);
  React.useEffect(() => {
    setSelectedFileId(current => (files.some(file => file.id === current) ? current : (files[0]?.id ?? null)));
  }, [files]);
  const selectedFile = files.find(file => file.id === selectedFileId) ?? files[0] ?? null;

  const isReady = !loading && !error;
  // Rejecting closes the merge request, so the server asks for both permissions.
  const permitted: Record<MergeRequestAction, boolean> = {
    approve: canReview,
    reject: canReview && canClose,
    merge: canMerge,
  };
  const isReviewable = mergeRequest?.state === 'opened' && isReady;

  const runAction = async (action: MergeRequestAction) => {
    if (!productId || !mergeRequest || runningAction) return;
    if (!permitted[action]) {
      addNotification(translate(locale, 'gitlabWorkspace.text211'), 'warning');
      return;
    }

    const ownsScreen = routeScope.capture();
    setRunningAction(action);
    try {
      const latest = await fetchMergeRequestForAction(read, productId, mergeRequest);
      if (!ownsScreen()) return;
      setMergeRequest(latest);
      if (action === 'merge' && !isMergeReady(latest)) {
        addNotification(t('gitlabWorkspace.mergeBlocked'), 'error');
        return;
      }

      const response = await postMergeRequestAction(productId, mergeRequest, action);
      if (!ownsScreen()) return;
      assertOk(response);
      addNotification(translate(locale, ACTION_SUCCESS_KEYS[action]), 'success');

      await loadDetail(mergeRequest);
      await reloadList({ configId: mergeRequest.configId, iid: mergeRequest.iid });
    } catch (failure: unknown) {
      if (!ownsScreen()) return;
      const fallback = translate(locale, 'ui.gitLabWorkspace.actionCouldNotCompleted2');
      addNotification(gitLabErrorMessage(failure, locale, fallback), 'error');
    } finally {
      setRunningAction(null);
    }
  };

  return {
    loading,
    error,
    tab,
    setTab,
    files,
    selectedFile,
    selectFile: setSelectedFileId,
    canApprove: permitted.approve && isReviewable,
    canReject: permitted.reject && isReviewable,
    canMerge: permitted.merge && mergeRequest !== null && isMergeReady(mergeRequest) && isReady,
    runningAction,
    runAction,
  };
}
