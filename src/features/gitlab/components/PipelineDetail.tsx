import { translate } from '@/i18n';
import type { PipelineJobsState } from '../hooks/usePipelineJobs';
import type { PipelineMobileDetail } from '../hooks/usePipelineMobileDetail';
import { useWorkspaceView } from '../hooks/useWorkspaceView';
import { groupPipelineJobs } from '../utils/pipelineJobs';
import { formatDateTime, getPipelineTone } from '../utils/workspaceHelpers';
import type { GitLabPipelineItem } from '../types';
import { PipelineJobDetail } from './PipelineJobDetail';
import { GitLabLink, SectionEyebrow, StatusBadge } from './WorkspacePrimitives';

type PipelineDetailProps = {
  pipeline: GitLabPipelineItem;
  jobs: PipelineJobsState;
  mobileDetail: PipelineMobileDetail;
  canCancel: boolean;
  onCancel: () => void;
};

export function PipelineDetail({ pipeline, jobs, mobileDetail, canCancel, onCancel }: PipelineDetailProps) {
  const { locale, workspace } = useWorkspaceView();
  const firstFailedJob = jobs.jobs.find(job => job.status === 'failed');
  const buttonClass = `rounded-md border px-3 py-2 text-sm font-semibold ${workspace.buttonSecondary}`;
  return (
    <section className={`min-w-0 rounded-md border p-4 ${workspace.surfaceSoft}`}>
      {mobileDetail.isOpen && (
        <button type="button" className="gl-pipeline-back mb-3" onClick={mobileDetail.close}>
          {locale === 'tr' ? 'Pipeline listesine dön' : 'Back to pipelines'}
        </button>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <SectionEyebrow>{translate(locale, 'gitlabWorkspace.text35')}</SectionEyebrow>
          <h3
            ref={mobileDetail.headingRef}
            tabIndex={-1}
            className={`mt-2 text-lg font-semibold ${workspace.textPrimary}`}
          >
            #{pipeline.id} · {pipeline.ref || '—'}
          </h3>
        </div>
        <div className="flex flex-wrap gap-2">
          <StatusBadge label={pipeline.status} tone={getPipelineTone(pipeline.status)} />
          <button
            type="button"
            onClick={onCancel}
            disabled={!canCancel}
            title={!canCancel ? translate(locale, 'gitlabWorkspace.text213') : undefined}
            className={`${buttonClass} disabled:opacity-50`}
          >
            {translate(locale, 'gitlabWorkspace.text37')}
          </button>
          {pipeline.webUrl ? (
            <GitLabLink href={pipeline.webUrl} className={buttonClass}>
              GitLab
            </GitLabLink>
          ) : null}
        </div>
      </div>
      <PipelineFacts pipeline={pipeline} jobs={jobs} />
      {firstFailedJob && (
        <button
          type="button"
          className={`rounded-md border px-3 py-2 text-sm ${workspace.buttonSecondary}`}
          onClick={() => jobs.selectJob(firstFailedJob)}
        >
          {locale === 'tr' ? 'İlk başarısız job’a git' : 'Go to first failed job'}
        </button>
      )}

      <div className="mt-4 grid min-w-0 gap-4">
        <div className="grid gap-2 md:grid-cols-2">
          <PipelineJobGroups jobs={jobs} onRetry={() => void jobs.load(pipeline)} />
        </div>
        {jobs.visibleCount < jobs.jobs.length && (
          <button
            type="button"
            className={`rounded-md border px-3 py-2 text-sm ${workspace.buttonSecondary}`}
            onClick={jobs.showMore}
          >
            {locale === 'tr' ? 'Daha fazla job göster' : 'Show more jobs'}
          </button>
        )}

        <div className={`min-w-0 rounded-md border ${workspace.border}`}>
          {jobs.selectedJob ? (
            <PipelineJobDetail
              job={jobs.selectedJob}
              trace={jobs.trace}
              permissions={jobs.permissions}
              onAction={action => void jobs.runAction(action)}
            />
          ) : (
            <div className={`p-5 text-sm ${workspace.textSecondary}`}>
              {translate(locale, 'gitlabWorkspace.text47')}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function PipelineFacts({ pipeline, jobs }: { pipeline: GitLabPipelineItem; jobs: PipelineJobsState }) {
  const { locale } = useWorkspaceView();
  const loadedJobs = jobs.loading || jobs.error ? null : jobs.jobs;
  const facts = [
    [locale === 'tr' ? 'Depo' : 'Repository', pipeline.projectName || pipeline.projectId],
    ['Commit SHA', pipeline.sha],
    [locale === 'tr' ? 'Tetikleyici' : 'Trigger', pipeline.source],
    [locale === 'tr' ? 'Oluşturulma' : 'Created', pipeline.createdAt && formatDateTime(pipeline.createdAt, locale)],
    [locale === 'tr' ? 'Süre' : 'Duration', pipeline.duration == null ? null : `${pipeline.duration}s`],
    [locale === 'tr' ? 'Yüklenen job’lar' : 'Loaded jobs', loadedJobs?.length],
    [
      locale === 'tr' ? 'Yüklenen başarısız job’lar' : 'Loaded failed jobs',
      loadedJobs?.filter(job => job.status === 'failed').length,
    ],
  ];
  return (
    <dl className="gl-pipeline-facts">
      {facts.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value ?? '—'}</dd>
        </div>
      ))}
    </dl>
  );
}

function PipelineJobGroups({ jobs, onRetry }: { jobs: PipelineJobsState; onRetry: () => void }) {
  const { theme, locale, t, workspace } = useWorkspaceView();
  if (jobs.loading) {
    return <div className={`text-sm ${workspace.textSecondary}`}>{translate(locale, 'gitlabWorkspace.text38')}</div>;
  }
  if (jobs.error) {
    return (
      <div role="alert" className="gl-notice">
        <p>{jobs.error}</p>
        <button type="button" onClick={onRetry}>
          {t('gitlabWorkspace.retry')}
        </button>
      </div>
    );
  }
  if (jobs.jobs.length === 0) {
    return <div className={`text-sm ${workspace.textSecondary}`}>{translate(locale, 'gitlabWorkspace.text39')}</div>;
  }
  const selectedClass = theme === 'dark' ? 'bg-slate-800' : 'bg-white';
  return groupPipelineJobs(jobs.jobs, jobs.visibleCount, locale).map(group => (
    <div key={group.label} className={`min-w-0 rounded-md border p-3 ${workspace.border}`}>
      <div className={`text-xs font-semibold ${workspace.textMuted}`}>
        {group.label} · {group.total}
      </div>
      <div className="mt-2 space-y-2">
        {group.jobs.map(job => {
          const isSelected = jobs.selectedJob?.id === job.id;
          return (
            <button
              key={job.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => jobs.selectJob(job)}
              className={`flex w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left ${isSelected ? selectedClass : workspace.hover}`}
            >
              <span className={`min-w-0 truncate text-sm font-semibold ${workspace.textPrimary}`}>{job.name}</span>
              <StatusBadge label={job.status} tone={getPipelineTone(job.status)} />
            </button>
          );
        })}
      </div>
    </div>
  ));
}
