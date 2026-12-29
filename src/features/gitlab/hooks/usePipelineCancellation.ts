import React from 'react';
import { translate } from '@/i18n';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import type { useAsyncScope } from '@/hooks/useAsyncScope';
import { assertOk, postPipelineCancel } from '../api/gitLabApi';
import { gitLabErrorMessage } from '../utils/workspaceModel';
import type { GitLabPipelineItem } from '../types';

type UsePipelineCancellationOptions = {
  productId: number | null;
  pipeline: GitLabPipelineItem | null;
  scope: ReturnType<typeof useAsyncScope>;
  canCancel: boolean;
  onCancelled: () => Promise<void>;
};

/** Cancels the opened pipeline after a confirmation that is bound to exactly that pipeline. */
export function usePipelineCancellation({
  productId,
  pipeline,
  scope,
  canCancel,
  onCancelled,
}: UsePipelineCancellationOptions) {
  const { locale } = useI18n();
  const { addNotification } = useNotification();
  const [pending, setPending] = React.useState<Pick<GitLabPipelineItem, 'id' | 'configId'> | null>(null);

  React.useEffect(() => {
    setPending(null);
  }, [pipeline?.id, pipeline?.configId, canCancel]);

  const isConfirmable =
    pending !== null && pending.id === pipeline?.id && pending.configId === pipeline.configId && canCancel;

  const request = () => {
    if (!productId || !pipeline) return;
    if (!canCancel) {
      addNotification(translate(locale, 'gitlabWorkspace.text198'), 'warning');
      return;
    }
    setPending({ id: pipeline.id, configId: pipeline.configId });
  };

  /** Rejects when the pipeline was not cancelled; the dialog then stays open and shows the failure. */
  const confirm = async () => {
    if (!isConfirmable || !pipeline) throw new Error('Scope changed');
    if (!productId) return;
    const ownsPipeline = scope.capture();
    try {
      const response = await postPipelineCancel(productId, pipeline);
      if (!ownsPipeline()) return;
      assertOk(response);
      addNotification(translate(locale, 'gitlabWorkspace.text201'), 'success');
      await onCancelled();
    } catch (error: unknown) {
      if (ownsPipeline()) {
        const fallback = translate(locale, 'gitlabWorkspace.text200');
        addNotification(gitLabErrorMessage(error, locale, fallback), 'error');
      }
      throw new Error('Pipeline cancellation failed');
    }
  };

  return { pending, isOpen: isConfirmable, request, confirm, dismiss: () => setPending(null) };
}
