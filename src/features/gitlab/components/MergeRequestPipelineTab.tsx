import { translate } from '@/i18n';
import { useWorkspaceView } from '../hooks/useWorkspaceView';
import { approvalsText, formatDateTime, getPipelineTone, getReviewTone } from '../utils/workspaceHelpers';
import type { MergeRequestItem, StatusTone } from '../types';
import { FactTile, GitLabLink, SectionEyebrow, StatusBadge } from './WorkspacePrimitives';

/** What the merge request itself says about its pipeline; the full detail lives in the pipelines section. */
export function MergeRequestPipelineTab({ mergeRequest }: { mergeRequest: MergeRequestItem }) {
  const { locale, workspace } = useWorkspaceView();
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
      <section className={`rounded-md border px-5 py-5 ${workspace.surfaceSoft}`}>
        <SectionEyebrow>{translate(locale, 'gitlabWorkspace.text138')}</SectionEyebrow>
        <PipelineFacts mergeRequest={mergeRequest} />
        <PipelineStages mergeRequest={mergeRequest} />
      </section>

      <aside className={`rounded-md border px-5 py-5 ${workspace.surfaceSoft}`}>
        <SectionEyebrow>{translate(locale, 'gitlabWorkspace.text159')}</SectionEyebrow>
        <div className={`mt-3 text-sm ${workspace.textSecondary}`}>{translate(locale, 'gitlabWorkspace.text160')}</div>
        {mergeRequest.pipelineWebUrl ? (
          <GitLabLink
            href={mergeRequest.pipelineWebUrl}
            className={`mt-5 inline-flex rounded-md px-4 py-2.5 text-sm font-semibold ${workspace.buttonPrimary}`}
          >
            {translate(locale, 'gitlabWorkspace.text161')}
          </GitLabLink>
        ) : (
          <div className={`mt-5 text-sm ${workspace.textSecondary}`}>
            {translate(locale, 'gitlabWorkspace.text162')}
          </div>
        )}
      </aside>
    </div>
  );
}

function PipelineFacts({ mergeRequest: item }: { mergeRequest: MergeRequestItem }) {
  const { locale } = useWorkspaceView();
  const facts = [
    {
      labelKey: 'gitlabWorkspace.text139',
      value: item.pipelineStatus || translate(locale, 'gitlabWorkspace.text179'),
    },
    {
      labelKey: 'gitlabWorkspace.text140',
      value: item.pipelineStatus ? translate(locale, 'gitlabWorkspace.text141') : '-',
    },
    { labelKey: 'gitlabWorkspace.text142', value: formatDateTime(item.updatedAt, locale) },
    {
      labelKey: 'gitlabWorkspace.text143',
      value: item.state === 'merged' ? formatDateTime(item.mergedAt, locale) : '-',
    },
    { labelKey: 'gitlabWorkspace.text144', value: item.projectName || item.projectId || '-' },
    {
      labelKey: 'gitlabWorkspace.text145',
      value: translate(locale, item.pipelineWebUrl ? 'gitlabWorkspace.text146' : 'gitlabWorkspace.text147'),
    },
    {
      labelKey: 'gitlabWorkspace.text148',
      value: item.commits?.length
        ? translate(locale, 'ui.gitLabWorkspace.commitChecks', { count: item.commits.length })
        : '-',
    },
    { labelKey: 'gitlabWorkspace.text149', value: translate(locale, 'gitlabWorkspace.text150') },
  ];
  return (
    <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
      {facts.map(({ labelKey, value }) => (
        <FactTile key={labelKey} label={translate(locale, labelKey)}>
          {value}
        </FactTile>
      ))}
    </div>
  );
}

function PipelineStages({ mergeRequest }: { mergeRequest: MergeRequestItem }) {
  const { theme, locale, workspace } = useWorkspaceView();
  const stages: Array<{ titleKey: string; status: string; tone: StatusTone }> = [
    {
      titleKey: 'gitlabWorkspace.text151',
      status: mergeRequest.pipelineStatus || translate(locale, 'gitlabWorkspace.text152'),
      tone: getPipelineTone(mergeRequest.pipelineStatus),
    },
    {
      titleKey: 'gitlabWorkspace.text153',
      status: approvalsText(mergeRequest, {
        complete: translate(locale, 'gitlabWorkspace.text92'),
        pending: translate(locale, 'gitlabWorkspace.text154'),
      }),
      tone: getReviewTone(mergeRequest),
    },
    {
      titleKey: 'gitlabWorkspace.text155',
      status: translate(locale, mergeRequest.hasConflicts ? 'gitlabWorkspace.text156' : 'gitlabWorkspace.text157'),
      tone: mergeRequest.hasConflicts ? 'danger' : 'success',
    },
  ];
  const cardClass = theme === 'dark' ? 'border-slate-800 bg-slate-950/55' : 'border-slate-200 bg-white/90';
  return (
    <div className="mt-5 grid gap-3 md:grid-cols-3">
      {stages.map(({ titleKey, status, tone }) => (
        <div key={titleKey} className={`rounded-md border px-4 py-4 ${cardClass}`}>
          <div className="flex items-center justify-between gap-3">
            <div className={`text-sm font-semibold ${workspace.textPrimary}`}>{translate(locale, titleKey)}</div>
            <StatusBadge label={status} tone={tone} />
          </div>
          <div className={`mt-3 text-xs leading-6 ${workspace.textSecondary}`}>
            {translate(locale, 'gitlabWorkspace.text158')}
          </div>
        </div>
      ))}
    </div>
  );
}
