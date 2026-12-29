import { translate, translateFor } from '@/i18n';
import { taskKey } from '@/features/task-management/utils/taskKey';
import { useSharedTaskDetails } from '../../../hooks/useSharedTaskDetails';
import type { Task } from '../../../types';
import { assigneeLabel, formatTaskDueDate, priorityLabel, workflowDisplayLabel } from '../../../utils/workItemDisplay';
import { EmbedMetaText, EmbedPriority, ResourceEmbedCard } from './ResourceEmbedCard';

const CLIPBOARD_ICON =
  'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-7 8h6m-6 4h3';

type TaskEmbedProps = {
  /** Only the id is trusted: the card shows what the server returns for the current user. */
  task: Task;
  isDark: boolean;
  locale: string;
  onOpen: (taskId: number) => void;
};

function TaskEmbedStatus({ loading, locale }: { loading: boolean; locale: string }) {
  return (
    <div
      className="my-1.5 flex items-center gap-2 rounded-xl border px-3 py-3 text-xs border-tr-border bg-tr-surface-muted text-tr-text-tertiary"
      role="status"
    >
      <svg
        aria-hidden="true"
        className="h-4 w-4 shrink-0"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
      >
        <rect x="5" y="10" width="14" height="11" rx="2" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3" />
      </svg>
      {translateFor(
        locale.startsWith('tr'),
        loading ? 'ui.messageEmbeds.loadingTask' : 'ui.messageEmbeds.taskUnavailableDoNot',
      )}
    </div>
  );
}

export function TaskEmbed({ task: reference, locale, onOpen }: TaskEmbedProps) {
  const { task, loading } = useSharedTaskDetails(reference.taskId);
  if (!task) return <TaskEmbedStatus loading={loading} locale={locale} />;

  const workflow = workflowDisplayLabel(task, locale);
  const priority = task.priority ? String(task.priority).toLowerCase() : null;

  return (
    <ResourceEmbedCard
      tone="indigo"
      iconPath={CLIPBOARD_ICON}
      title={task.title}
      openLabel={translate(locale, 'ui.messageEmbeds.openTask')}
      onOpen={() => onOpen(task.taskId)}
      badge={
        priority ? (
          <EmbedPriority priority={priority} label={priorityLabel(locale, priority, 'task')} />
        ) : (
          <EmbedMetaText>{translate(locale, 'ui.messageEmbeds.none')}</EmbedMetaText>
        )
      }
      meta={
        <>
          <EmbedMetaText>{taskKey(task.taskId)}</EmbedMetaText>
          {workflow && <EmbedMetaText>{workflow}</EmbedMetaText>}
          {task.assignedTo && <EmbedMetaText>{assigneeLabel(task.assignedTo, locale)}</EmbedMetaText>}
        </>
      }
      footer={task.dueDate ? <EmbedMetaText>{formatTaskDueDate(task.dueDate, locale)}</EmbedMetaText> : <span />}
    />
  );
}
