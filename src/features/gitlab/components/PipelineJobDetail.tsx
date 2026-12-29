import { translate } from '@/i18n';
import { safeHttpUrl } from '@/lib/security/navigationSecurity';
import type { JobAction } from '../api/gitLabApi';
import type { PipelineJobPermissions, PipelineJobsState } from '../hooks/usePipelineJobs';
import { useWorkspaceView } from '../hooks/useWorkspaceView';
import { getPipelineTone } from '../utils/workspaceHelpers';
import type { GitLabPipelineJob } from '../types';
import { TraceViewer } from './TraceViewer';
import { GitLabLink, StatusBadge } from './WorkspacePrimitives';

type PipelineJobDetailProps = {
  job: GitLabPipelineJob;
  trace: PipelineJobsState['trace'];
  permissions: PipelineJobPermissions;
  onAction: (action: JobAction) => void;
};

export function PipelineJobDetail({ job, trace, permissions, onAction }: PipelineJobDetailProps) {
  const { locale, workspace } = useWorkspaceView();
  return (
    <div>
      <div className={`border-b p-4 ${workspace.border}`}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className={`text-sm font-semibold ${workspace.textPrimary}`}>{job.name}</div>
            <div className={`mt-1 text-xs ${workspace.textSecondary}`}>
              {job.stage} · {job.runnerDescription || translate(locale, 'gitlabWorkspace.text40')} ·{' '}
              {job.duration == null ? '—' : `${job.duration}s`}
            </div>
            <StatusBadge label={job.status} tone={getPipelineTone(job.status)} />
          </div>
          <div className="flex flex-wrap gap-2">
            {job.webUrl && safeHttpUrl(job.webUrl) && (
              <GitLabLink
                href={job.webUrl}
                className={`rounded-md border px-3 py-2 text-xs ${workspace.buttonSecondary}`}
              >
                {locale === 'tr' ? 'GitLab’da aç' : 'Open in GitLab'}
              </GitLabLink>
            )}
            <JobButton
              label={translate(locale, 'gitlabWorkspace.text41')}
              allowed={permissions.canViewLogs}
              deniedHint={translate(locale, 'gitlabWorkspace.text214')}
              onClick={() => void trace.load(job)}
            />
            <JobButton
              label={translate(locale, 'gitlabWorkspace.text32')}
              allowed={permissions.canRetry}
              deniedHint={translate(locale, 'gitlabWorkspace.text215')}
              onClick={() => onAction('retry')}
            />
            {job.manual ? (
              <JobButton
                label={translate(locale, 'gitlabWorkspace.text42')}
                allowed={permissions.canPlay}
                deniedHint={translate(locale, 'gitlabWorkspace.text216')}
                onClick={() => onAction('play')}
              />
            ) : null}
          </div>
        </div>
      </div>
      <JobLog job={job} trace={trace} canViewLogs={permissions.canViewLogs} />
    </div>
  );
}

function JobButton({
  label,
  allowed,
  deniedHint,
  onClick,
}: {
  label: string;
  allowed: boolean;
  /** Tooltip that names the missing permission. */
  deniedHint: string;
  onClick: () => void;
}) {
  const { workspace } = useWorkspaceView();
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!allowed}
      title={allowed ? undefined : deniedHint}
      className={`rounded-md border px-3 py-2 text-xs font-semibold ${workspace.buttonSecondary} disabled:opacity-50`}
    >
      {label}
    </button>
  );
}

function JobLog({
  job,
  trace: { trace, loading, error, load },
  canViewLogs,
}: Pick<PipelineJobDetailProps, 'job' | 'trace'> & { canViewLogs: boolean }) {
  const { locale, t } = useWorkspaceView();
  if (loading) return <JobLogStatus text={translate(locale, 'gitlabWorkspace.text44')} />;
  if (!canViewLogs) return <JobLogStatus text={translate(locale, 'gitlabWorkspace.text45')} />;
  if (error) {
    return (
      <div role="alert" className="gl-notice">
        {error}
        <button type="button" onClick={() => void load(job)}>
          {t('gitlabWorkspace.retry')}
        </button>
      </div>
    );
  }
  if (!trace?.trace) return <JobLogStatus text={translate(locale, 'gitlabWorkspace.text46')} />;
  return (
    <TraceViewer key={`${job.configId}:${job.id}`} trace={trace.trace} truncated={trace.truncated} locale={locale} />
  );
}

function JobLogStatus({ text }: { text: string }) {
  return (
    <p role="status" className="p-4">
      {text}
    </p>
  );
}
