import { translate } from '@/i18n';
import { useWorkspaceView } from '../hooks/useWorkspaceView';
import { byLatestActivity, mergeRequestKey, selectAttentionItems } from '../utils/mergeRequestQueue';
import { formatRelativeDate, getPipelineTone, getReadiness } from '../utils/workspaceHelpers';
import type { OverviewSummary } from '../utils/overviewSummary';
import type { GitLabPipelineItem, MergeRequestItem, ViewPreset } from '../types';
import { EmptyWorkspaceState, SectionEyebrow, StatusBadge } from './WorkspacePrimitives';

const FAILED_PIPELINE_LIMIT = 5;
const RECENT_ITEM_LIMIT = 6;

type OverviewSectionProps = {
  mergeRequests: MergeRequestItem[];
  mergeRequestsLoading: boolean;
  failedPipelines: GitLabPipelineItem[];
  pipelinesLoading: boolean;
  pipelinesFailed: boolean;
  listFailed: boolean;
  summary: OverviewSummary;
  activePreset: ViewPreset;
  onOpenPreset: (preset: ViewPreset) => void;
  onOpenQueue: () => void;
  onOpenMergeRequest: (item: MergeRequestItem) => void;
  onOpenPipeline: (pipeline: GitLabPipelineItem) => void;
};

export function OverviewSection({
  mergeRequests,
  mergeRequestsLoading,
  failedPipelines,
  pipelinesLoading,
  pipelinesFailed,
  listFailed,
  summary,
  activePreset,
  onOpenPreset,
  onOpenQueue,
  onOpenMergeRequest,
  onOpenPipeline,
}: OverviewSectionProps) {
  const { locale, workspace } = useWorkspaceView();
  return (
    <div className="gl-overview grid gap-4">
      <section className={`rounded-md border p-5 ${workspace.surface}`}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <SectionEyebrow>{translate(locale, 'gitlabWorkspace.text7')}</SectionEyebrow>
            <h2 className={`mt-2 text-xl font-semibold ${workspace.textPrimary}`}>
              {translate(locale, 'gitlabWorkspace.text8')}
            </h2>
            <p className={`mt-1 text-sm ${workspace.textSecondary}`}>{translate(locale, 'gitlabWorkspace.text9')}</p>
          </div>
          <button
            type="button"
            onClick={onOpenQueue}
            className={`rounded-md border px-3 py-2 text-sm font-semibold ${workspace.buttonSecondary}`}
          >
            {translate(locale, 'gitlabWorkspace.text10')}
          </button>
        </div>
        <div className={`mt-5 divide-y overflow-hidden rounded-md border ${workspace.border}`}>
          {!pipelinesFailed && !pipelinesLoading && (
            <FailedPipelineList pipelines={failedPipelines} onOpen={onOpenPipeline} />
          )}
          <AttentionList
            items={selectAttentionItems(mergeRequests)}
            loading={mergeRequestsLoading}
            degraded={listFailed || pipelinesFailed}
            hasFailedPipelines={failedPipelines.length > 0}
            onOpen={onOpenMergeRequest}
          />
        </div>
      </section>

      <aside className="space-y-4">
        <SavedViews summary={summary} activePreset={activePreset} onOpen={onOpenPreset} />
        <RecentActivity mergeRequests={mergeRequests} onOpen={onOpenMergeRequest} />
      </aside>
    </div>
  );
}

function FailedPipelineList({
  pipelines,
  onOpen,
}: {
  pipelines: GitLabPipelineItem[];
  onOpen: (pipeline: GitLabPipelineItem) => void;
}) {
  const { locale, workspace } = useWorkspaceView();
  return pipelines.slice(0, FAILED_PIPELINE_LIMIT).map(pipeline => (
    <button
      key={`pipeline-${pipeline.configId}-${pipeline.id}`}
      type="button"
      onClick={() => onOpen(pipeline)}
      className={`flex w-full items-center gap-4 px-4 py-3 text-left ${workspace.hover}`}
    >
      <StatusBadge label="failed" tone="danger" />
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold">Pipeline #{pipeline.id}</div>
        <div className={`mt-1 truncate text-xs ${workspace.textSecondary}`}>
          {pipeline.projectName || pipeline.projectId} · {pipeline.ref}
        </div>
      </div>
      <span className={`text-xs ${workspace.textSecondary}`}>
        {formatRelativeDate(pipeline.updatedAt || pipeline.createdAt, locale)}
      </span>
    </button>
  ));
}

function AttentionList({
  items,
  loading,
  degraded,
  hasFailedPipelines,
  onOpen,
}: {
  items: MergeRequestItem[];
  loading: boolean;
  degraded: boolean;
  hasFailedPipelines: boolean;
  onOpen: (item: MergeRequestItem) => void;
}) {
  const { locale, t, workspace } = useWorkspaceView();
  if (loading) {
    return (
      <div className={`p-5 text-sm ${workspace.textSecondary}`}>{translate(locale, 'gitlabWorkspace.text11')}</div>
    );
  }
  if (items.length === 0 && !hasFailedPipelines) {
    return degraded ? (
      <EmptyWorkspaceState title={t('gitlabWorkspace.degraded')} description={t('gitlabWorkspace.unavailable')} />
    ) : (
      <EmptyWorkspaceState
        title={translate(locale, 'gitlabWorkspace.text12')}
        description={translate(locale, 'gitlabWorkspace.text13')}
      />
    );
  }
  return items.map(item => {
    const readiness = getReadiness(item);
    return (
      <button
        key={mergeRequestKey(item)}
        type="button"
        onClick={() => onOpen(item)}
        className={`flex w-full items-center gap-4 px-4 py-3 text-left transition ${workspace.hover}`}
      >
        <StatusBadge label={readiness.label} tone={readiness.tone} />
        <div className="min-w-0 flex-1">
          <div className={`truncate text-sm font-semibold ${workspace.textPrimary}`}>{item.title}</div>
          <div className={`mt-1 truncate text-xs ${workspace.textSecondary}`}>
            !{item.iid} · {item.projectName || item.projectId} · {item.sourceBranch || '-'} to{' '}
            {item.targetBranch || '-'}
          </div>
        </div>
        <StatusBadge
          label={item.pipelineStatus || translate(locale, 'gitlabWorkspace.text179')}
          tone={getPipelineTone(item.pipelineStatus)}
        />
      </button>
    );
  });
}

const SAVED_VIEWS: Array<{ preset: ViewPreset; labelKey: string }> = [
  { preset: 'all-open', labelKey: 'gitlabWorkspace.text15' },
  { preset: 'failed-pipelines', labelKey: 'gitlabWorkspace.text18' },
  { preset: 'recently-merged', labelKey: 'gitlabWorkspace.text19' },
];

function SavedViews({
  summary,
  activePreset,
  onOpen,
}: {
  summary: OverviewSummary;
  activePreset: ViewPreset;
  onOpen: (preset: ViewPreset) => void;
}) {
  const { locale, workspace } = useWorkspaceView();
  return (
    <section className={`rounded-md border p-5 ${workspace.surface}`}>
      <SectionEyebrow>{translate(locale, 'gitlabWorkspace.text14')}</SectionEyebrow>
      <div className="mt-4 grid gap-2">
        {SAVED_VIEWS.map(({ preset, labelKey }) => (
          <button
            key={preset}
            type="button"
            onClick={() => onOpen(preset)}
            className={`flex items-center justify-between rounded-md border px-3 py-2.5 text-sm font-semibold ${activePreset === preset ? workspace.buttonPrimary : workspace.buttonSecondary}`}
          >
            <span>{translate(locale, labelKey)}</span>
            {/* The list failed: no count of this column is trustworthy, not even the pipeline one. */}
            <span>{(summary.listAvailable ? summary.counts[preset] : null) ?? '—'}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

function RecentActivity({
  mergeRequests,
  onOpen,
}: {
  mergeRequests: MergeRequestItem[];
  onOpen: (item: MergeRequestItem) => void;
}) {
  const { locale, t, workspace } = useWorkspaceView();
  return (
    <section className={`rounded-md border p-5 ${workspace.surface}`}>
      <SectionEyebrow>{translate(locale, 'gitlabWorkspace.text20')}</SectionEyebrow>
      <div className="mt-4 space-y-3">
        {mergeRequests.length === 0 ? (
          <p className={`text-sm ${workspace.textSecondary}`}>{t('gitlabWorkspace.noRequests')}</p>
        ) : null}
        {[...mergeRequests]
          .sort(byLatestActivity)
          .slice(0, RECENT_ITEM_LIMIT)
          .map(item => (
            <button
              key={mergeRequestKey(item)}
              type="button"
              onClick={() => onOpen(item)}
              className={`block w-full rounded-md px-3 py-2 text-left ${workspace.hover}`}
            >
              <div className={`truncate text-sm font-semibold ${workspace.textPrimary}`}>{item.title}</div>
              <div className={`mt-1 text-xs ${workspace.textSecondary}`}>
                {translate(locale, 'gitlabWorkspace.text21')}
                {formatRelativeDate(item.updatedAt || item.createdAt, locale)}
              </div>
            </button>
          ))}
      </div>
    </section>
  );
}
