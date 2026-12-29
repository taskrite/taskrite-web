import { translate } from '@/i18n';
import type { ProductColumn, Task } from '../../types';

// New products are created with English default board columns. Shown in another interface language they are
// translated; a label a team typed itself is never changed.
const DEFAULT_LABELS: Record<string, string> = {
  todo: 'todo',
  'to do': 'todo',
  'to-do': 'todo',
  'in progress': 'inProgress',
  inprogress: 'inProgress',
  'in-progress': 'inProgress',
  review: 'review',
  'in review': 'review',
  'code review': 'review',
  done: 'done',
  completed: 'done',
};

export function localizeDefaultColumnLabel(label: string | null | undefined, locale: string): string {
  const raw = (label ?? '').trim();
  const key = DEFAULT_LABELS[raw.toLowerCase()];
  return key ? translate(locale, `ui.boardColumns.${key}`) : raw;
}

/**
 * The task's status as the board names it, or an empty string when it is not known. A known column comes first: it
 * follows a move at once, while `statusLabel` dates from the last load. `task.status` is no substitute, because it
 * reads "todo" whenever the API sent no status.
 */
export function taskStatusLabel(
  task: Pick<Task, 'statusLabel' | 'productColumnId'>,
  locale: string,
  columns: Pick<ProductColumn, 'id' | 'columnLabel'>[] = [],
): string {
  const column = columns.find(({ id }) => id === task.productColumnId);
  return localizeDefaultColumnLabel(column?.columnLabel || task.statusLabel, locale);
}

export function localizeDefaultColumns<T extends Pick<ProductColumn, 'columnLabel'>>(
  columns: T[],
  locale: string,
): T[] {
  let changed = false;
  const next = columns.map(column => {
    const label = localizeDefaultColumnLabel(column.columnLabel, locale);
    if (label === column.columnLabel) return column;
    changed = true;
    return { ...column, columnLabel: label };
  });
  return changed ? next : columns;
}
