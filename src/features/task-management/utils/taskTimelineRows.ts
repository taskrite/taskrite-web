import type { ProductColumn, Task } from '../types';
import { columnAccentColor, isColumnDoneLike } from './taskDisplay';
import { deliveryState, type DeliveryState } from './taskViewModels';

export type TimelineGroupBy = 'status' | 'assignee';
export type TimelineRow = {
  task: Task;
  dueTime: number;
  dayIndex: number;
  state: DeliveryState;
  column: ProductColumn | null;
};
export type TimelineGroup = {
  key: string;
  label: string;
  color?: string;
  rows: TimelineRow[];
  collapsedByDefault: boolean;
};
export type TimelineEntry =
  | { kind: 'group'; key: string; group: TimelineGroup; open: boolean }
  | { kind: 'task'; key: string; row: TimelineRow }
  | { kind: 'more'; key: string; group: TimelineGroup; hidden: number; expanded: boolean };

/** A group longer than this shows its first rows and a "show more" row. */
const GROUP_PREVIEW = 10;

export function buildTimelineRows(
  datedTasks: Array<{ task: Task; dueTime: number }>,
  columnsById: ReadonlyMap<number, ProductColumn>,
  todayTime: number,
  dayIndexOf: (time: number) => number,
): TimelineRow[] {
  return datedTasks.map(({ task, dueTime }) => {
    const column = task.productColumnId != null ? (columnsById.get(task.productColumnId) ?? null) : null;
    const done = column ? isColumnDoneLike(column) : false;
    return { task, dueTime, dayIndex: dayIndexOf(dueTime), state: deliveryState(dueTime, todayTime, done), column };
  });
}

function collectRows(rows: TimelineRow[], keyOf: (row: TimelineRow) => string): Map<string, TimelineRow[]> {
  const collected = new Map<string, TimelineRow[]>();
  for (const row of rows) {
    const key = keyOf(row);
    const group = collected.get(key);
    if (group) group.push(row);
    else collected.set(key, [row]);
  }
  return collected;
}

/** One group per person in alphabetical order; work without an assignee comes last. */
export function groupRowsByAssignee(rows: TimelineRow[], locale: string, unassignedLabel: string): TimelineGroup[] {
  const compareNames = (a: string, b: string) => {
    if (a === '') return 1;
    return b === '' ? -1 : a.localeCompare(b, locale);
  };
  return [...collectRows(rows, row => row.task.assignee?.trim() ?? '')]
    .sort(([a], [b]) => compareNames(a, b))
    .map(([name, groupRows]) => ({
      key: `assignee:${name}`,
      label: name || unassignedLabel,
      rows: groupRows,
      collapsedByDefault: false,
    }));
}

/** One group per board column in board order, then the statuses of tasks whose column is unknown. */
export function groupRowsByColumn(rows: TimelineRow[], columns: ProductColumn[]): TimelineGroup[] {
  const byColumn = collectRows(rows, row => (row.column ? String(row.column.id) : `status:${row.task.status}`));
  const groups: TimelineGroup[] = [];
  for (const column of [...columns].sort((a, b) => (a.columnOrder ?? 0) - (b.columnOrder ?? 0))) {
    const columnRows = byColumn.get(String(column.id));
    if (!columnRows) continue;
    byColumn.delete(String(column.id));
    groups.push({
      key: `column:${column.id}`,
      label: column.columnLabel || column.columnName,
      color: columnAccentColor(column.color),
      rows: columnRows,
      collapsedByDefault: isColumnDoneLike(column),
    });
  }
  for (const [key, statusRows] of byColumn)
    groups.push({ key, label: statusRows[0].task.status || '—', rows: statusRows, collapsedByDefault: false });
  return groups;
}

/** The lines to draw: group headers, the rows of open groups and a "show more" line for long groups. */
export function buildTimelineEntries(
  groups: TimelineGroup[],
  openState: Record<string, boolean>,
  expandedState: Record<string, boolean>,
): TimelineEntry[] {
  return groups.flatMap((group): TimelineEntry[] => {
    const open = openState[group.key] ?? !group.collapsedByDefault;
    const header: TimelineEntry = { kind: 'group', key: `g:${group.key}`, group, open };
    if (!open) return [header];
    const expanded = expandedState[group.key] ?? false;
    const shownRows = expanded ? group.rows : group.rows.slice(0, GROUP_PREVIEW);
    const entries = [
      header,
      ...shownRows.map((row): TimelineEntry => ({ kind: 'task', key: `t:${row.task.id}`, row })),
    ];
    if (group.rows.length > GROUP_PREVIEW)
      entries.push({
        kind: 'more',
        key: `m:${group.key}`,
        group,
        hidden: group.rows.length - GROUP_PREVIEW,
        expanded,
      });
    return entries;
  });
}
