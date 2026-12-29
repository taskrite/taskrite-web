import React from 'react';
import { translate } from '@/i18n';
import { useI18n } from '@/context/LanguageContext';
import { useAsyncScope, useLatestRequest } from '@/hooks/useAsyncScope';
import { isAbortError } from '@/lib/api/errorShape';
import { fetchPipelines } from '../api/gitLabApi';
import { gitLabErrorMessage, isAccessDenied } from '../utils/workspaceModel';
import type { DeveloperSection, GitLabPipelineItem, ViewPreset } from '../types';
import { usePipelineCancellation } from './usePipelineCancellation';
import { usePipelineJobs, type PipelineJobPermissions } from './usePipelineJobs';

type UseGitLabPipelinesOptions = {
  productId: number | null;
  section: DeveloperSection;
  /** Repository filter; 0 means every repository. */
  configId: number;
  viewPreset: ViewPreset;
  /** Owned by the page because the permission check depends on the opened pipeline. */
  selectedPipeline: GitLabPipelineItem | null;
  setSelectedPipeline: React.Dispatch<React.SetStateAction<GitLabPipelineItem | null>>;
  permissions: PipelineJobPermissions & { canCancel: boolean };
};

/** The pipeline list of the overview and pipelines sections, with the jobs of the opened pipeline. */
export function useGitLabPipelines({
  productId,
  section,
  configId,
  viewPreset,
  selectedPipeline,
  setSelectedPipeline,
  permissions,
}: UseGitLabPipelinesOptions) {
  const { locale } = useI18n();
  const [pipelines, setPipelines] = React.useState<GitLabPipelineItem[]>([]);
  const [page, setPage] = React.useState(1);
  const [loading, setLoading] = React.useState(false);
  const [loaded, setLoaded] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [syncAt, setSyncAt] = React.useState<string | null>(null);
  const listScope = useAsyncScope(`${productId}:${configId}:${page}:${section}`);
  const listRequest = useLatestRequest(listScope);
  const jobsScope = useAsyncScope(`${listScope.key}:${selectedPipeline?.configId}:${selectedPipeline?.id}`);
  const jobs = usePipelineJobs({ productId, pipeline: selectedPipeline, scope: jobsScope, permissions });
  const { selectedJob, clear: clearJobs, load: loadJobs } = jobs;
  const loadTrace = jobs.trace.load;

  React.useLayoutEffect(() => {
    setPipelines([]);
    setLoaded(false);
    setSyncAt(null);
    setSelectedPipeline(null);
    clearJobs();
  }, [configId, page, setSelectedPipeline, clearJobs]);

  const load = React.useCallback(async () => {
    if (!productId) return;
    const request = listRequest.begin();
    setLoading(true);
    setError(null);
    try {
      const items = await fetchPipelines(
        productId,
        {
          configId: configId || undefined,
          status: section === 'pipelines' && viewPreset === 'failed-pipelines' ? 'failed' : undefined,
          page,
        },
        request.signal,
      );
      if (!request.isCurrent()) return;
      setPipelines(items);
      setLoaded(true);
      setSyncAt(new Date().toISOString());
      setSelectedPipeline(current =>
        current && items.some(item => item.configId === current.configId && item.id === current.id)
          ? current
          : (items[0] ?? null),
      );
    } catch (failure: unknown) {
      if (!request.isCurrent() || isAbortError(failure)) return;
      if (isAccessDenied(failure)) {
        setPipelines([]);
        setSelectedPipeline(null);
        clearJobs();
      }
      // After any other failure the last successful list stays visible as stale data.
      setError(gitLabErrorMessage(failure, locale, translate(locale, 'gitlabWorkspace.text190')));
    } finally {
      if (request.isCurrent()) setLoading(false);
    }
  }, [productId, configId, page, section, viewPreset, listRequest, setSelectedPipeline, clearJobs, locale]);

  const cancellation = usePipelineCancellation({
    productId,
    pipeline: selectedPipeline,
    scope: jobsScope,
    canCancel: permissions.canCancel,
    onCancelled: load,
  });

  React.useEffect(() => {
    if (section !== 'pipelines' && section !== 'overview') return;
    void load();
  }, [section, load]);

  React.useEffect(() => {
    if (section !== 'pipelines') return;
    void loadJobs(selectedPipeline);
  }, [section, loadJobs, selectedPipeline]);

  React.useEffect(() => {
    if (section !== 'pipelines') return;
    void loadTrace(selectedJob);
  }, [section, loadTrace, selectedJob]);

  return {
    items: pipelines,
    page,
    setPage,
    loading,
    loaded,
    error,
    syncAt,
    load,
    selected: selectedPipeline,
    select: setSelectedPipeline,
    jobs,
    cancellation,
    canCancel: permissions.canCancel,
  };
}

export type GitLabPipelinesState = ReturnType<typeof useGitLabPipelines>;
