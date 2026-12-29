import type { ProductColumn } from '../../types';
import { localizeDefaultColumnLabel } from '../../utils/board/columnLabels';

const TASK_LIST_FIELDS = [
  { key: 'title', width: 340, sort: 'title' },
  { key: 'status', width: 130, sort: 'status' },
  { key: 'column', width: 150 },
  { key: 'priority', width: 118, sort: 'priority' },
  { key: 'assignee', width: 176, sort: 'assignee' },
  { key: 'storyPoints', width: 104, sort: 'storyPoints' },
  { key: 'dueDate', width: 136, sort: 'dueDate' },
  { key: 'sprint', width: 124 },
] as const;

export type TaskListField = (typeof TASK_LIST_FIELDS)[number]['key'];
export type OptionalTaskListField = Exclude<TaskListField, 'title'>;

/** With the standard workflow every column name already says the status, so a separate Status column only repeats it. */
export function offeredListFields(
  columns: ProductColumn[],
  isTurkish: boolean,
  getColumnStatusLabel: (status: ProductColumn['status']) => string,
) {
  const statusRepeatsColumn =
    columns.length > 0 &&
    columns.every(
      column =>
        localizeDefaultColumnLabel(column.columnLabel, isTurkish ? 'tr' : 'en')
          .trim()
          .toLocaleLowerCase() === getColumnStatusLabel(column.status).trim().toLocaleLowerCase(),
    );
  return TASK_LIST_FIELDS.filter(field => field.key !== 'status' || !statusRepeatsColumn);
}
