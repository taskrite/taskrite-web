import { calendarDay, formatCalendarDay, parseBusinessTimestamp } from '@/lib/format/businessTime';
import { getDateLocale } from '@/lib/format/localeFormatting';
import type { Priority, Status, SubTodo, Todo, Translator } from '../types';
import { deadlineDays } from './productivityModel';

/** Workflow order; also the order of the board columns. */
export const STATUS_ORDER: Status[] = ['todo', 'in-progress', 'done'];

export function formatRelativeDate(dateStr: string | undefined, t: Translator, now: Date | string) {
  if (!dateStr) return t('todos.dateLabels.notScheduled');
  const diffDays = deadlineDays(dateStr, now);
  if (diffDays === null) return t('todos.dateLabels.notScheduled');
  if (diffDays === -1) return t('todosWave.oneDayOverdue');
  if (diffDays < 0) return t('todos.dateLabels.overdueWithCount', { count: Math.abs(diffDays) });
  if (diffDays === 0) return t('todos.dateLabels.today');
  if (diffDays === 1) return t('todos.dateLabels.tomorrow');
  return t('todos.dateLabels.leftWithCount', { count: diffDays });
}

/** The deadline as a date. It names a day, so it is the same in every time zone. */
export function formatDueDate(dueDate: string | undefined, locale: string) {
  return calendarDay(dueDate)
    ? formatCalendarDay(dueDate, getDateLocale(locale), { day: '2-digit', month: 'short', year: 'numeric' })
    : '-';
}

/** The day of a moment, such as when a todo was created. */
export function formatAbsoluteDate(dateStr: string | number | undefined, locale: string) {
  if (!dateStr) return '-';
  const date = parseBusinessTimestamp(dateStr);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleDateString(getDateLocale(locale), {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatDateTime(dateStr: string | number | undefined, locale: string) {
  if (!dateStr) return '-';
  const date = parseBusinessTimestamp(dateStr);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleString(getDateLocale(locale), {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function statusTone(status: Status): 'info' | 'success' | 'neutral' {
  if (status === 'in-progress') return 'info';
  if (status === 'done') return 'success';
  return 'neutral';
}

export function statusLabel(status: Status, t: Translator) {
  if (status === 'todo') return t('todos.detail.statusTodo');
  if (status === 'in-progress') return t('todos.detail.statusInProgress');
  return t('todos.detail.statusDone');
}

export function priorityLabel(priority: Priority | 'all', t: Translator) {
  if (priority === 'all') return t('todos.filterLabels.all');
  if (priority === 'high') return t('todos.priorityText.high');
  if (priority === 'medium') return t('todos.priorityText.medium');
  return t('todos.priorityText.low');
}

/** `total` is undefined while neither the task summary nor its checklist has been loaded. */
export type ChecklistCounts = { done: number; total: number | undefined };

/** Counts from the loaded items when available, otherwise from the summary sent with the task. */
export function countChecklist(todo: Todo, items: SubTodo[] | undefined): ChecklistCounts {
  if (!items) return { total: todo.checklistTotal, done: todo.checklistCompleted ?? 0 };
  return { total: items.length, done: items.filter(item => item.isCompleted).length };
}

export type TodoHistoryEntry = { id: string; title: string; meta: string };

/** The API keeps no audit trail for personal tasks; the history is derived from the task's own dates. */
export function buildTodoHistory(todo: Todo, items: SubTodo[], t: Translator, locale: string): TodoHistoryEntry[] {
  const entries: TodoHistoryEntry[] = [
    {
      id: `created-${todo.id}`,
      title: t('todos.enterprise.historyCreated'),
      meta: formatDateTime(todo.createdAt, locale),
    },
    {
      id: `status-${todo.id}`,
      title: t('todos.enterprise.historyStatus', { status: statusLabel(todo.status, t) }),
      meta:
        todo.status === 'done' && todo.completedAt
          ? formatDateTime(todo.completedAt, locale)
          : t('todosWave.currentState'),
    },
  ];
  if (todo.dueDate) {
    entries.push({
      id: `due-${todo.id}`,
      title: t('todos.enterprise.historyDueDate'),
      meta: formatDueDate(todo.dueDate, locale),
    });
  }
  if (items.length) {
    entries.push({
      id: `checklist-${todo.id}`,
      title: t('todos.enterprise.historyChecklist', {
        completed: items.filter(item => item.isCompleted).length,
        total: items.length,
      }),
      meta: formatDateTime(items[items.length - 1].createdAt, locale),
    });
  }
  return entries;
}
