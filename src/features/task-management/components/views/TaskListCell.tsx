import type React from 'react';
import { PriorityBars } from '@/components/ui/PriorityBars';
import UserAvatar from '@/components/ui/UserAvatar';
import { translate } from '@/i18n';
import type { ProductColumn, Task } from '../../types';
import { TASK_PRIORITIES, taskTypeLabel } from '../../utils/planning/taskPlanning';
import { isTaskUnassigned, taskAssigneeLabel } from '../../utils/taskAssignee';
import { extractDateOnly, isTaskOverdue } from '../../utils/taskDisplay';
import { taskKey } from '../../utils/taskKey';
import type { TaskListField } from './taskListFields';

const NO_VALUE = '—';

/** What the cells need besides their own task; the same for every row. */
export type TaskListCellContext = {
  theme: 'light' | 'dark';
  locale: string;
  columns: ProductColumn[];
  todayIso: string;
  formatDueDay: (isoDate: string) => string | null;
  formatDateSafe: (date: string) => string;
  getColumnStatusLabel: (status: ProductColumn['status']) => string;
  onOpenTask: (task: Task) => void;
  onChangeColumn?: (task: Task, productColumnId: number) => void | Promise<void>;
  onChangePriority?: (task: Task, priority: Task['priority']) => void | Promise<void>;
};

type CellProps = { task: Task; column: ProductColumn | null; context: TaskListCellContext };

/** Formats a due day as "12 Dec"; the year appears only for dates outside the current year. */
export function createDueDayFormatter(locale: string, todayIso: string) {
  const dateLocale = locale === 'tr' ? 'tr-TR' : 'en-US';
  const dayOptions = { timeZone: 'UTC', month: 'short', day: 'numeric' } as const;
  const thisYear = new Intl.DateTimeFormat(dateLocale, dayOptions);
  const otherYear = new Intl.DateTimeFormat(dateLocale, { ...dayOptions, year: 'numeric' });
  const yearOf = (isoDate: string) => isoDate.slice(0, 4);
  return (isoDate: string): string | null => {
    const date = new Date(`${isoDate}T00:00:00Z`);
    if (!Number.isFinite(date.getTime())) return null;
    return (yearOf(isoDate) === yearOf(todayIso) ? thisYear : otherYear).format(date);
  };
}

/** Accessible name of an inline select: "Priority · ABC-12". */
const inlineSelectLabel = (field: TaskListField, task: Task, locale: string) =>
  `${translate(locale, `taskWorkspace.listColumns.${field}`)} · ${taskKey(task.id, task.productId)}`;

function TitleCell({ task, context }: CellProps) {
  const type = task.taskType ?? 'task';
  return (
    <div className="task-list-name">
      <span className="task-card-type-dot" data-type={type} title={taskTypeLabel(type, context.locale)} />
      <span className="task-card-key">{taskKey(task.id, task.productId)}</span>
      <button type="button" className="task-list-title" title={task.title} onClick={() => context.onOpenTask(task)}>
        {task.title}
      </button>
    </div>
  );
}

function StatusCell({ task, column, context }: CellProps) {
  return (
    <span className="task-workflow-status" data-status={column?.status ?? task.status}>
      {column ? context.getColumnStatusLabel(column.status) : task.status}
    </span>
  );
}

function ColumnCell({ task, column, context }: CellProps) {
  const { columns, locale, onChangeColumn } = context;
  if (onChangeColumn && columns.length) {
    return (
      <select
        className="task-list-inline-select task-list-status-pill"
        data-status={column?.status ?? task.status}
        value={task.productColumnId ?? ''}
        aria-label={inlineSelectLabel('column', task, locale)}
        onChange={event => {
          const next = Number(event.target.value);
          if (next && next !== task.productColumnId) void onChangeColumn(task, next);
        }}
      >
        {task.productColumnId == null && <option value="">{NO_VALUE}</option>}
        {columns.map(option => (
          <option key={option.id} value={option.id}>
            {option.columnLabel}
          </option>
        ))}
      </select>
    );
  }
  if (!column) return NO_VALUE;
  return (
    <span className="task-list-status-pill task-list-ellipsis" data-status={column.status} title={column.columnLabel}>
      {column.columnLabel}
    </span>
  );
}

function PriorityCell({ task, context }: CellProps) {
  const { locale, onChangePriority } = context;
  const label = (priority: string) => translate(locale, `taskManagement.${priority}`);
  return (
    <span className="task-priority-icon task-list-priority" data-priority={task.priority}>
      <PriorityBars priority={task.priority} />
      {onChangePriority ? (
        <select
          className="task-list-inline-select"
          value={task.priority}
          aria-label={inlineSelectLabel('priority', task, locale)}
          onChange={event => {
            const next = event.target.value as Task['priority'];
            if (next !== task.priority) void onChangePriority(task, next);
          }}
        >
          {TASK_PRIORITIES.map(value => (
            <option key={value} value={value}>
              {label(value)}
            </option>
          ))}
        </select>
      ) : (
        label(task.priority)
      )}
    </span>
  );
}

function AssigneeCell({ task, context }: CellProps) {
  const name = taskAssigneeLabel(task, context.locale);
  const unassigned = isTaskUnassigned(task);
  return (
    <span className="task-list-assignee">
      <span aria-hidden="true">
        <UserAvatar displayName={unassigned ? undefined : name} isDark={context.theme === 'dark'} size="xs" />
      </span>
      <span className="task-list-ellipsis" data-unassigned={unassigned || undefined} title={name}>
        {name}
      </span>
    </span>
  );
}

function DueDateCell({ task, column, context }: CellProps) {
  if (!task.dueDate) return NO_VALUE;
  const iso = extractDateOnly(task.dueDate);
  const overdue = isTaskOverdue(task, column, context.todayIso);
  return (
    <span className="task-list-date" data-overdue={overdue || undefined}>
      <time dateTime={iso || undefined}>
        {(iso && context.formatDueDay(iso)) || context.formatDateSafe(task.dueDate)}
      </time>
      {overdue && <> · {translate(context.locale, 'ui.taskCard.late')}</>}
    </span>
  );
}

function StoryPointsCell({ task }: CellProps) {
  return task.storyPoints ?? NO_VALUE;
}

function SprintCell({ task }: CellProps) {
  return (
    <span className="task-list-ellipsis" title={task.sprintName || undefined}>
      {task.sprintName || NO_VALUE}
    </span>
  );
}

const CELLS: Record<TaskListField, (props: CellProps) => React.ReactNode> = {
  title: TitleCell,
  status: StatusCell,
  column: ColumnCell,
  priority: PriorityCell,
  assignee: AssigneeCell,
  storyPoints: StoryPointsCell,
  dueDate: DueDateCell,
  sprint: SprintCell,
};

export function TaskListCell({ field, ...props }: CellProps & { field: TaskListField }) {
  const Cell = CELLS[field];
  return <Cell {...props} />;
}
