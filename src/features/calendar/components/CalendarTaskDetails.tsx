import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { CalendarTaskItem, ThemeMode } from '../types';
import type { CalendarCopy } from '../utils/copy';
import { formatCalendarDate } from '../utils/dateLabels';
import { InspectorBackButton, InspectorCloseButton } from './InspectorButtons';
import {
  AssigneeChip,
  TaskPriority,
  calendarTaskKey,
  isDueToday,
  overdueDays,
  taskStatusText,
  taskStatusTone,
} from './presentation';

function DueAlert({ task, copy }: { task: CalendarTaskItem; copy: CalendarCopy }) {
  const daysLate = overdueDays(task);
  if (daysLate > 0) {
    return (
      <p className="cal-task-detail-alert" data-tone="danger">
        {daysLate === 1 ? copy.detailOverdueOne : copy.detailOverdueOther.replace('{count}', String(daysLate))}
      </p>
    );
  }
  if (!isDueToday(task)) return null;
  return (
    <p className="cal-task-detail-alert" data-tone="warning">
      {copy.detailDueToday}
    </p>
  );
}

/** Read-only summary of a task due on the calendar; editing happens in the task drawer. */
export default function CalendarTaskDetails({
  theme,
  copy,
  task,
  onBack,
  onClose,
  onOpenTask,
}: {
  theme: ThemeMode;
  copy: CalendarCopy;
  task: CalendarTaskItem;
  onBack?: () => void;
  onClose: () => void;
  onOpenTask: () => void;
}) {
  const workspace = getWorkspaceStyles(theme);
  const dueLabel = task.dueDate
    ? formatCalendarDate(task.dueDate, copy, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })
    : '—';

  return (
    <div className={`cal-task-detail flex min-h-0 flex-1 flex-col ${workspace.pageAltBg}`}>
      <header className="cal-task-detail-header">
        <div className="flex items-center gap-1">
          {onBack ? <InspectorBackButton label={copy.previous} onClick={onBack} /> : null}
          <span className="cal-task-detail-kind">{copy.taskItem}</span>
          <span className="cal-task-detail-key">{calendarTaskKey(task)}</span>
        </div>
        <InspectorCloseButton label={copy.close} onClick={onClose} />
      </header>
      <div className="cal-task-detail-body">
        <h2 className={workspace.textPrimary}>{task.title}</h2>
        <DueAlert task={task} copy={copy} />
        {task.description ? (
          <p className={`cal-task-detail-description ${workspace.textSecondary}`}>{task.description}</p>
        ) : null}
        <dl className="cal-task-detail-facts" aria-label={copy.detailFacts}>
          <div>
            <dt>{copy.status}</dt>
            <dd>
              <span className="tr-status-pill" data-tone={taskStatusTone(task)}>
                {taskStatusText(task, copy.localeCode)}
              </span>
            </dd>
          </div>
          <div>
            <dt>{copy.priority}</dt>
            <dd>{task.priority ? <TaskPriority priority={task.priority} localeCode={copy.localeCode} /> : '—'}</dd>
          </div>
          <div>
            <dt>{copy.assignee}</dt>
            <dd>
              <AssigneeChip name={task.assigneeName} unassignedLabel={copy.dayUnassigned} />
            </dd>
          </div>
          <div>
            <dt>{copy.due}</dt>
            <dd data-overdue={overdueDays(task) > 0 || undefined}>{dueLabel}</dd>
          </div>
        </dl>
      </div>
      <footer className="cal-task-detail-footer">
        <button type="button" className="calendar-primary" onClick={onOpenTask}>
          {copy.openTask}
          <span aria-hidden="true"> ↗</span>
        </button>
      </footer>
    </div>
  );
}
