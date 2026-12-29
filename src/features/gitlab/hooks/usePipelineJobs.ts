import React from 'react';
import { translate } from '@/i18n';
import { useAppDialog } from '@/context/AppDialogContext';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { useLatestRequest, type useAsyncScope } from '@/hooks/useAsyncScope';
import { isAbortError } from '@/lib/api/errorShape';
import { assertOk, fetchPipelineJobs, postJobAction, type JobAction } from '../api/gitLabApi';
import { JOB_PAGE_SIZE } from '../utils/pipelineJobs';
import { gitLabErrorMessage } from '../utils/workspaceModel';
import type { GitLabPipelineItem, GitLabPipelineJob } from '../types';
import { useJobTrace } from './useJobTrace';

export type PipelineJobPermissions = { canViewLogs: boolean; canRetry: boolean; canPlay: boolean };

type UsePipelineJobsOptions = {
  productId: number | null;
  pipeline: GitLabPipelineItem | null;
  /** Owned by the opened pipeline: jobs that arrive after it changed are dropped. */
  scope: ReturnType<typeof useAsyncScope>;
  permissions: PipelineJobPermissions;
};

const ACTION_TEXT_KEYS: Record<JobAction, { confirm: string; success: string }> = {
  retry: { confirm: 'gitlabWorkspace.text193', success: 'gitlabWorkspace.text196' },
  play: { confirm: 'gitlabWorkspace.text194', success: 'gitlabWorkspace.text197' },
};

/** A failed pipeline is opened to see what broke, so its first failed job is selected. */
function preferredJob(pipeline: GitLabPipelineItem, jobs: GitLabPipelineJob[]) {
  const failed = pipeline.status === 'failed' ? jobs.find(job => job.status === 'failed') : undefined;
  return failed ?? jobs[0] ?? null;
}

/** Jobs of the opened pipeline, the selected job with its log, and retry and play. */
export function usePipelineJobs({ productId, pipeline, scope, permissions }: UsePipelineJobsOptions) {
  const { locale } = useI18n();
  const { addNotification } = useNotification();
  const [jobs, setJobs] = React.useState<GitLabPipelineJob[]>([]);
  const [selectedJob, setSelectedJob] = React.useState<GitLabPipelineJob | null>(null);
  const [visibleCount, setVisibleCount] = React.useState(JOB_PAGE_SIZE);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const dialog = useAppDialog(`${productId}:${selectedJob?.id}:${pipeline?.id}`);
  const latestRequest = useLatestRequest(scope);
  const trace = useJobTrace({
    productId,
    jobsScopeKey: scope.key,
    job: selectedJob,
    canViewLogs: permissions.canViewLogs,
  });
  const clearTrace = trace.clear;

  React.useLayoutEffect(() => {
    setJobs([]);
    setSelectedJob(null);
    setError(null);
  }, [scope.key]);

  const clear = React.useCallback(() => {
    setJobs([]);
    setSelectedJob(null);
    clearTrace();
  }, [clearTrace]);

  const load = React.useCallback(
    async (target: GitLabPipelineItem | null) => {
      if (!productId || !target) {
        setJobs([]);
        setLoading(false);
        setSelectedJob(null);
        return;
      }
      const request = latestRequest.begin();
      setLoading(true);
      setError(null);
      clear();
      setVisibleCount(JOB_PAGE_SIZE);
      try {
        const items = await fetchPipelineJobs(productId, target, request.signal);
        if (!request.isCurrent()) return;
        setJobs(items);
        setSelectedJob(current =>
          current && items.some(item => item.id === current.id) ? current : preferredJob(target, items),
        );
      } catch (failure: unknown) {
        if (!request.isCurrent() || isAbortError(failure)) return;
        setJobs([]);
        setError(gitLabErrorMessage(failure, locale, translate(locale, 'gitlabWorkspace.unavailable')));
      } finally {
        if (request.isCurrent()) setLoading(false);
      }
    },
    [productId, latestRequest, clear, locale],
  );

  const runAction = (action: JobAction) =>
    dialog.guard(async () => {
      if (!productId || !selectedJob || !pipeline) return;
      if (action === 'retry' ? !permissions.canRetry : !permissions.canPlay) {
        addNotification(translate(locale, 'gitlabWorkspace.text192'), 'warning');
        return;
      }

      const texts = ACTION_TEXT_KEYS[action];
      const ownsJob = trace.scope.capture();
      const confirmed = await dialog.confirm({ description: translate(locale, texts.confirm), variant: 'danger' });
      if (!confirmed || !ownsJob()) return;

      try {
        const response = await postJobAction(productId, selectedJob, action);
        if (!ownsJob()) return;
        assertOk(response);
        addNotification(translate(locale, texts.success), 'success');
        await load(pipeline);
      } catch (failure: unknown) {
        if (!ownsJob()) return;
        addNotification(gitLabErrorMessage(failure, locale, translate(locale, 'gitlabWorkspace.text195')), 'error');
      }
    }, undefined);

  return {
    jobs,
    loading,
    error,
    load,
    clear,
    selectedJob,
    selectJob: setSelectedJob,
    visibleCount,
    showMore: () => setVisibleCount(count => count + JOB_PAGE_SIZE),
    trace,
    runAction,
    permissions,
  };
}

export type PipelineJobsState = ReturnType<typeof usePipelineJobs>;
