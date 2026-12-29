import { translate } from '@/i18n';
import type { Filter, ProductColumn } from '../../types';
import { priorityLabel } from '../planning/taskPlanning';
import type { TaskBoardAssigneeFilterOption } from './boardSelectors';
import { EMPTY_BOARD_FILTER, type BoardFilter } from './boardViews';

type DueFilter = NonNullable<Filter['due']>;
export type BoardFilterKey =
  'search' | 'priority' | 'status' | 'columnId' | 'due' | 'myTasks' | 'assignees' | 'epic' | 'blocked';
export type BoardFilterChip = { key: BoardFilterKey; label: string };

export const clearBoardFilter = (filter: BoardFilter, key: BoardFilterKey): BoardFilter => ({
  ...filter,
  [key]: EMPTY_BOARD_FILTER[key],
});

/** Clears everything the "Filters" menu sets; search, people and "My tasks" have their own controls. */
export const clearAdvancedFilters = (filter: BoardFilter): BoardFilter => ({
  ...filter,
  priority: '',
  status: '',
  columnId: '',
  due: '',
  epic: '',
  blocked: false,
});

/** How many filters the badge of the "Filters" button shows. */
export const countAdvancedFilters = (filter: BoardFilter): number =>
  [filter.priority, filter.status, filter.columnId, filter.due, filter.epic].filter(Boolean).length;

export const dueFilterLabels = (locale: string): Record<DueFilter, string> => ({
  '': translate(locale, 'taskWorkspace.listColumns.dueDate'),
  overdue: translate(locale, 'taskWorkspace.overdue'),
  today: translate(locale, 'taskWorkspace.today'),
  week: translate(locale, 'taskWorkspace.nextWeek'),
  none: translate(locale, 'taskWorkspace.noDate'),
});

/** The selected person's name, or "3 people" when several are selected. */
export function assigneeSelectionLabel(
  assignees: string[],
  options: TaskBoardAssigneeFilterOption[],
  t: (key: string) => string,
): string {
  if (assignees.length !== 1) return `${assignees.length} ${t('taskManagement.persons')}`;
  return options.find(option => option.value === assignees[0])?.label ?? assignees[0];
}

type ChipContext = {
  locale: string;
  t: (key: string) => string;
  columns: ProductColumn[];
  assigneeOptions: TaskBoardAssigneeFilterOption[];
  epicOptions: Array<{ id: number; title: string }>;
  getColumnStatusLabel: (status: ProductColumn['status']) => string;
};

function epicFilterLabel(epic: number | 'none', { locale, epicOptions }: ChipContext): string {
  if (epic === 'none') return translate(locale, 'taskPlanning.noEpic');
  const title = epicOptions.find(option => option.id === epic)?.title ?? `#${epic}`;
  return `${translate(locale, 'taskPlanning.epic')}: ${title}`;
}

/** One removable chip per active filter, in the order they appear under the toolbar. */
export function buildActiveFilterChips(filter: BoardFilter, context: ChipContext): BoardFilterChip[] {
  const { locale, t, columns, assigneeOptions, getColumnStatusLabel } = context;
  const chips: BoardFilterChip[] = [];
  if (filter.search) chips.push({ key: 'search', label: `"${filter.search}"` });
  if (filter.assignees.length > 0)
    chips.push({ key: 'assignees', label: assigneeSelectionLabel(filter.assignees, assigneeOptions, t) });
  if (filter.priority) chips.push({ key: 'priority', label: priorityLabel(filter.priority, locale) });
  if (filter.status) chips.push({ key: 'status', label: getColumnStatusLabel(filter.status) });
  if (filter.columnId)
    chips.push({
      key: 'columnId',
      label: columns.find(column => column.id === filter.columnId)?.columnLabel ?? String(filter.columnId),
    });
  if (filter.due) chips.push({ key: 'due', label: dueFilterLabels(locale)[filter.due] });
  if (filter.epic) chips.push({ key: 'epic', label: epicFilterLabel(filter.epic, context) });
  if (filter.myTasks) chips.push({ key: 'myTasks', label: translate(locale, 'taskWorkspace.myTasks') });
  if (filter.blocked) chips.push({ key: 'blocked', label: translate(locale, 'taskWorkspace.blockedOnly') });
  return chips;
}
