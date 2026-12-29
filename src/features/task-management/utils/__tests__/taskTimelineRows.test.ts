import type { ProductColumn, Task } from '../../types';
import {
  buildTimelineEntries,
  buildTimelineRows,
  groupRowsByAssignee,
  groupRowsByColumn,
  type TimelineRow,
} from '../taskTimelineRows';
import { indexTaskColumns } from '../taskViewModels';

const columns = [
  { id: 2, columnLabel: 'Done', columnOrder: 2, color: 'green', status: 'done' },
  { id: 1, columnLabel: 'To do', columnOrder: 1, color: 'blue', status: 'todo' },
] as ProductColumn[];
const DAY = 86_400_000;
const TODAY = 10 * DAY;
const dated = (id: number, dueTime: number, changes: Partial<Task> = {}) => ({
  dueTime,
  task: { id, title: `Task ${id}`, productColumnId: 1, status: 'todo', assignee: '', ...changes } as Task,
});
const rowsOf = (tasks: ReturnType<typeof dated>[]): TimelineRow[] =>
  buildTimelineRows(tasks, indexTaskColumns(columns), TODAY, time => time / DAY);

test('places each task on its day with a delivery state', () => {
  const rows = rowsOf([dated(1, 9 * DAY), dated(2, 9 * DAY, { productColumnId: 2 }), dated(3, 20 * DAY)]);
  expect(rows.map(row => [row.dayIndex, row.state])).toEqual([
    [9, 'overdue'],
    [9, 'done'],
    [20, 'planned'],
  ]);
});

test('groups by column in board order, then by status for unknown columns', () => {
  const groups = groupRowsByColumn(
    rowsOf([
      dated(1, TODAY, { productColumnId: 77, status: 'review' }),
      dated(2, TODAY, { productColumnId: 2 }),
      dated(3, TODAY),
    ]),
    columns,
  );
  expect(groups.map(group => [group.key, group.label, group.collapsedByDefault])).toEqual([
    ['column:1', 'To do', false],
    ['column:2', 'Done', true],
    ['status:review', 'review', false],
  ]);
});

test('groups by assignee with unassigned work last', () => {
  const rows = rowsOf([dated(1, TODAY), dated(2, TODAY, { assignee: 'Zoe' }), dated(3, TODAY, { assignee: ' Ada ' })]);
  expect(groupRowsByAssignee(rows, 'en-US', 'Unassigned').map(group => group.label)).toEqual([
    'Ada',
    'Zoe',
    'Unassigned',
  ]);
});

test('previews long groups and hides the rows of closed ones', () => {
  const rows = rowsOf(Array.from({ length: 12 }, (_, index) => dated(index + 1, TODAY)));
  const [group] = groupRowsByColumn(rows, columns);
  const entries = buildTimelineEntries([group], {}, {});
  expect(entries).toHaveLength(12);
  expect(entries[11]).toMatchObject({ kind: 'more', hidden: 2, expanded: false });
  expect(buildTimelineEntries([group], {}, { [group.key]: true })).toHaveLength(14);
  expect(buildTimelineEntries([group], { [group.key]: false }, {})).toHaveLength(1);
});
