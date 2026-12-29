import { translate } from '@/i18n';
import { useWorkspaceView } from '../hooks/useWorkspaceView';
import { formatRelativeDate, getPipelineTone } from '../utils/workspaceHelpers';
import type { GitLabPipelineItem } from '../types';
import { EmptyWorkspaceState, StatusBadge } from './WorkspacePrimitives';

const SHORT_SHA_LENGTH = 12;

type PipelineListProps = {
  pipelines: GitLabPipelineItem[];
  selected: GitLabPipelineItem | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onSelect: (pipeline: GitLabPipelineItem, trigger: HTMLButtonElement) => void;
};

export function PipelineList(props: PipelineListProps) {
  const { workspace } = useWorkspaceView();
  return (
    <div className={`gl-pipeline-list overflow-hidden rounded-md border ${workspace.border}`}>
      <PipelineListBody {...props} />
    </div>
  );
}

function PipelineListBody({ pipelines, selected, loading, error, onRetry, onSelect }: PipelineListProps) {
  const { locale, workspace } = useWorkspaceView();
  if (loading) {
    return (
      <div className={`p-5 text-sm ${workspace.textSecondary}`}>{translate(locale, 'gitlabWorkspace.text30')}</div>
    );
  }
  if (error) {
    return (
      <EmptyWorkspaceState
        title={translate(locale, 'gitlabWorkspace.text31')}
        description={error}
        action={
          <button
            type="button"
            onClick={onRetry}
            className={`rounded-md border px-4 py-2.5 text-sm font-semibold ${workspace.buttonSecondary}`}
          >
            {translate(locale, 'gitlabWorkspace.text32')}
          </button>
        }
      />
    );
  }
  if (pipelines.length === 0) {
    return (
      <EmptyWorkspaceState
        title={translate(locale, 'gitlabWorkspace.text33')}
        description={translate(locale, 'gitlabWorkspace.text34')}
      />
    );
  }
  return pipelines.map(pipeline => (
    <PipelineRow
      key={`${pipeline.configId}-${pipeline.id}`}
      pipeline={pipeline}
      isSelected={selected?.configId === pipeline.configId && selected.id === pipeline.id}
      onSelect={onSelect}
    />
  ));
}

function PipelineRow({
  pipeline,
  isSelected,
  onSelect,
}: {
  pipeline: GitLabPipelineItem;
  isSelected: boolean;
  onSelect: PipelineListProps['onSelect'];
}) {
  const { theme, locale, workspace } = useWorkspaceView();
  const selectedClass = theme === 'dark' ? 'bg-blue-500/10' : 'bg-blue-50';
  return (
    <button
      type="button"
      aria-pressed={isSelected}
      onClick={event => onSelect(pipeline, event.currentTarget)}
      className={`grid w-full gap-3 border-b px-4 py-3 text-left last:border-b-0 ${workspace.border} ${isSelected ? selectedClass : workspace.hover}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className={`truncate text-sm font-semibold ${workspace.textPrimary}`}>Pipeline #{pipeline.id}</div>
          <div className={`mt-1 truncate text-xs ${workspace.textSecondary}`}>
            {pipeline.projectName || pipeline.projectId} · {pipeline.ref || '-'}
          </div>
        </div>
        <StatusBadge label={pipeline.status || 'unknown'} tone={getPipelineTone(pipeline.status)} />
      </div>
      <div className={`flex flex-wrap items-center gap-2 text-xs ${workspace.textSecondary}`}>
        <span className="font-mono">{pipeline.sha ? pipeline.sha.slice(0, SHORT_SHA_LENGTH) : '-'}</span>
        <span>·</span>
        <span>{pipeline.source || 'pipeline'}</span>
        <span>·</span>
        <span>{formatRelativeDate(pipeline.updatedAt || pipeline.createdAt, locale)}</span>
      </div>
    </button>
  );
}
