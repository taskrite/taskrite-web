import React from 'react';
import { translate } from '@/i18n';
import { useI18n } from '@/context/LanguageContext';
import { useAsyncScope, useLatestRequest } from '@/hooks/useAsyncScope';
import { isAbortError } from '@/lib/api/errorShape';
import { fetchJobTrace } from '../api/gitLabApi';
import { gitLabErrorMessage } from '../utils/workspaceModel';
import type { GitLabJobTrace, GitLabPipelineJob } from '../types';

type UseJobTraceOptions = {
  productId: number | null;
  /** Key of the scope that owns the job list. */
  jobsScopeKey: string;
  job: GitLabPipelineJob | null;
  canViewLogs: boolean;
};

/** Log of the selected job. A log never stays visible after the job, the scope or the permission changed. */
export function useJobTrace({ productId, jobsScopeKey, job, canViewLogs }: UseJobTraceOptions) {
  const { locale } = useI18n();
  const [trace, setTrace] = React.useState<GitLabJobTrace | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const scope = useAsyncScope(`${jobsScopeKey}:${job?.id}:${canViewLogs}`);
  const latestRequest = useLatestRequest(scope);

  React.useLayoutEffect(() => {
    setTrace(null);
    setError(null);
  }, [scope.key]);

  const load = React.useCallback(
    async (target: GitLabPipelineJob | null) => {
      if (!productId || !target || !canViewLogs) {
        setTrace(null);
        setLoading(false);
        setError(null);
        return;
      }
      const request = latestRequest.begin();
      setLoading(true);
      setTrace(null);
      setError(null);
      try {
        const nextTrace = await fetchJobTrace(productId, target, request.signal);
        if (request.isCurrent()) setTrace(nextTrace);
      } catch (failure: unknown) {
        if (!request.isCurrent() || isAbortError(failure)) return;
        setTrace(null);
        setError(gitLabErrorMessage(failure, locale, translate(locale, 'gitlabWorkspace.text191')));
      } finally {
        if (request.isCurrent()) setLoading(false);
      }
    },
    [productId, canViewLogs, latestRequest, locale],
  );

  const clear = React.useCallback(() => setTrace(null), []);

  return { trace, loading, error, load, clear, scope };
}
