import { PriorityBars } from '@/components/ui/PriorityBars';
import { taskStatusLabel } from '@/features/task-management/utils/board/columnLabels';
import { taskHref, taskKey } from '@/features/task-management/utils/taskKey';
import { translate, type Locale } from '@/i18n';
import { useWorkspaceView } from '../hooks/useWorkspaceView';
import type { RelatedTaskMatch } from '../types';
import { EmptyWorkspaceState, FactTile, SectionEyebrow } from './WorkspacePrimitives';

function formatDueDate(dueDate: string | null | undefined, locale: Locale) {
  if (!dueDate) return '-';
  return new Date(dueDate).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
}

/** The TaskRite task that the branch, title or description of the merge request refers to. */
export function LinkedTaskCard({
  match: { task, confidence },
  onOpen,
}: {
  match: RelatedTaskMatch;
  onOpen: (href: string) => void;
}) {
  const { locale, workspace, tileClass } = useWorkspaceView();
  if (!task) {
    return (
      <EmptyWorkspaceState
        title={translate(locale, 'gitlabWorkspace.text121')}
        description={translate(locale, 'gitlabWorkspace.text122')}
      />
    );
  }
  return (
    <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
      <div className={`rounded-md px-4 py-4 ${tileClass}`}>
        <SectionEyebrow>{translate(locale, 'gitlabWorkspace.text113')}</SectionEyebrow>
        <button
          type="button"
          className={`mt-2 text-left text-sm font-semibold hover:underline ${workspace.textPrimary}`}
          onClick={() => onOpen(taskHref(task.id, task.productId))}
        >
          <span className="text-[var(--tr-accent-primary,#2563eb)]">{taskKey(task.id, task.productId)}</span> ·{' '}
          {task.title}
        </button>
      </div>
      <FactTile label={translate(locale, 'gitlabWorkspace.text114')}>
        <span className="tr-priority" data-priority={task.priority}>
          <PriorityBars priority={task.priority} size={12} />
          {translate(locale, `taskManagement.${task.priority}`)}
        </span>
      </FactTile>
      <FactTile label={translate(locale, 'gitlabWorkspace.text115')}>{task.sprintName || '-'}</FactTile>
      <FactTile label={translate(locale, 'gitlabWorkspace.text116')}>{task.storyPoints ?? '-'}</FactTile>
      <FactTile label={translate(locale, 'gitlabWorkspace.text117')}>{formatDueDate(task.dueDate, locale)}</FactTile>
      <FactTile label={translate(locale, 'gitlabWorkspace.text118')}>{task.assignee || '-'}</FactTile>
      <FactTile label={translate(locale, 'gitlabWorkspace.text119')}>{taskStatusLabel(task, locale) || '-'}</FactTile>
      <FactTile label={translate(locale, 'gitlabWorkspace.text120')}>
        {translate(locale, `gitlabMatch.${confidence}`)}
      </FactTile>
    </div>
  );
}
