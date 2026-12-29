import { getT, type Locale } from '@/i18n';
import type { ProductColumn, Task } from '../types';
import { isTaskUnassigned, taskAssigneeGroupKey, taskAssigneeLabel } from './taskAssignee';
import { columnAccentColor, isColumnDoneLike } from './taskDisplay';

export type TaskListGroupBy = 'none' | 'column' | 'priority' | 'assignee';

export type TaskListGroup = {
  key: string;
  label: string;
  /** Position of the group; all groups of one grouping use the same type. */
  rank: number | string;
  color?: string;
  priority?: string;
  collapsedByDefault: boolean;
};

/**
 * One rendered line of the table body: a group header, a task or a group's "show more" row.
 * `index` and `before` count the task rows above it, which is what paging works with.
 */
export type TaskListEntry =
  | { kind: 'group'; group: TaskListGroup; before: number }
  | { kind: 'task'; task: Task; group: TaskListGroup | null; index: number }
  | { kind: 'more'; group: TaskListGroup; hidden: number; expanded: boolean; before: number };

export type TaskListEntries = { list: TaskListEntry[]; taskCount: number };
export type GroupResolver = (task: Task) => TaskListGroup;

/** A group longer than this shows its first rows and a "show more" row. */
const GROUP_PREVIEW = 10;

const PRIORITY_RANK: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };
const LAST_NUMBER_RANK = 999;
const LAST_TEXT_RANK = '\uffff';

/** Tells which group a task belongs to; null when the list is not grouped. */
export function createGroupResolver(
  groupBy: TaskListGroupBy,
  columnsById: ReadonlyMap<number, ProductColumn>,
  locale: Locale,
): GroupResolver | null {
  const resolvers: Record<TaskListGroupBy, GroupResolver | null> = {
    none: null,
    column: task => {
      const column = columnsById.get(task.productColumnId!);
      return {
        key: `c:${column?.id ?? 0}`,
        label: column?.columnLabel ?? '—',
        rank: column?.columnOrder ?? LAST_NUMBER_RANK,
        color: column ? columnAccentColor(column.color) : undefined,
        collapsedByDefault: Boolean(column && isColumnDoneLike(column)),
      };
    },
    priority: task => ({
      key: `p:${task.priority}`,
      label: getT(locale)(`taskManagement.${task.priority}`),
      rank: PRIORITY_RANK[task.priority] ?? 9,
      priority: task.priority,
      collapsedByDefault: false,
    }),
    // Group by assignee identity so two people sharing a display name stay separate; the name is only the label.
    assignee: task => {
      const name = taskAssigneeLabel(task, locale);
      const identity = taskAssigneeGroupKey(task);
      return {
        key: `a:${identity}`,
        label: name,
        rank: isTaskUnassigned(task) ? LAST_TEXT_RANK : `${name.toLocaleLowerCase(locale)}\u0000${identity}`,
        collapsedByDefault: false,
      };
    },
  };
  return resolvers[groupBy];
}

const compareRanks = (a: TaskListGroup['rank'], b: TaskListGroup['rank']) => {
  if (a < b) return -1;
  return a > b ? 1 : 0;
};

/** Brings the tasks of a group together (board order, priority or name) and keeps the given order inside it. */
export function orderByGroup(tasks: Task[], groupOf: GroupResolver | null): Task[] {
  if (!groupOf) return tasks;
  return tasks
    .map((task, index) => ({ task, index, rank: groupOf(task).rank }))
    .sort((a, b) => compareRanks(a.rank, b.rank) || a.index - b.index)
    .map(item => item.task);
}

export type GroupTotals = { count: number; points: number };

export function sumGroups(tasks: Task[], groupOf: GroupResolver | null): Map<string, GroupTotals> {
  const totals = new Map<string, GroupTotals>();
  if (!groupOf) return totals;
  for (const task of tasks) {
    const { key } = groupOf(task);
    const total = totals.get(key) ?? { count: 0, points: 0 };
    total.count += 1;
    total.points += task.storyPoints ?? 0;
    totals.set(key, total);
  }
  return totals;
}

type GroupView = {
  isCollapsed: (group: TaskListGroup) => boolean;
  isExpanded: (group: TaskListGroup) => boolean;
};

/** Every line the table could show, before paging: collapsed groups keep only their header, long ones are shortened. */
export function buildListEntries(
  orderedTasks: Task[],
  groupOf: GroupResolver | null,
  { isCollapsed, isExpanded }: GroupView,
): TaskListEntries {
  if (!groupOf) {
    const list = orderedTasks.map((task, index): TaskListEntry => ({ kind: 'task', task, group: null, index }));
    return { list, taskCount: list.length };
  }
  const list: TaskListEntry[] = [];
  let taskCount = 0;
  let start = 0;
  while (start < orderedTasks.length) {
    const group = groupOf(orderedTasks[start]);
    let end = start + 1;
    while (end < orderedTasks.length && groupOf(orderedTasks[end]).key === group.key) end += 1;
    list.push({ kind: 'group', group, before: taskCount });
    if (!isCollapsed(group)) {
      const size = end - start;
      const long = size > GROUP_PREVIEW;
      const expanded = isExpanded(group);
      const shownEnd = long && !expanded ? start + GROUP_PREVIEW : end;
      for (const task of orderedTasks.slice(start, shownEnd))
        list.push({ kind: 'task', task, group, index: taskCount++ });
      if (long) list.push({ kind: 'more', group, hidden: size - GROUP_PREVIEW, expanded, before: taskCount });
    }
    start = end;
  }
  return { list, taskCount };
}

export type TaskListPage = { start: number; end: number; isLast: boolean };

/**
 * The lines of one page. A header shows on the page holding its group's first row (collapsed groups at the end go on
 * the last page), a "show more" row follows its group's last shown row, and a group cut by a page break repeats its
 * header.
 */
export function selectPageEntries(
  entries: TaskListEntry[],
  page: TaskListPage,
  isCollapsed: (group: TaskListGroup) => boolean,
): TaskListEntry[] {
  const rows: TaskListEntry[] = [];
  let currentGroup: string | null = null;
  for (const entry of entries) {
    if (entry.kind === 'task') {
      if (entry.index < page.start || entry.index >= page.end) continue;
      if (entry.group && entry.group.key !== currentGroup) {
        rows.push({ kind: 'group', group: entry.group, before: entry.index });
        currentGroup = entry.group.key;
      }
      rows.push(entry);
    } else if (entry.kind === 'group') {
      // An open group's header comes with its first task on the page; a collapsed group has no task to bring it.
      const onThisPage =
        (entry.before >= page.start && entry.before < page.end) || (page.isLast && entry.before >= page.end);
      if (isCollapsed(entry.group) && onThisPage) {
        rows.push(entry);
        currentGroup = entry.group.key;
      }
    } else if (entry.before > page.start && entry.before <= page.end) rows.push(entry);
  }
  return rows;
}
