import type { ProductColumn, Task } from '../../types';
import {
  buildListEntries,
  createGroupResolver,
  orderByGroup,
  selectPageEntries,
  sumGroups,
  type TaskListEntry,
  type TaskListGroup,
} from '../taskListRows';
import { indexTaskColumns } from '../taskViewModels';

const columns = [
  { id: 1, columnLabel: 'To do', columnOrder: 0, color: 'blue', status: 'todo' },
  { id: 2, columnLabel: 'Done', columnOrder: 1, color: 'green', status: 'done' },
] as ProductColumn[];
const task = (id: number, changes: Partial<Task> = {}) =>
  ({ id, title: `Task ${id}`, productColumnId: 1, priority: 'low', assignee: '', ...changes }) as Task;
const byColumn = createGroupResolver('column', indexTaskColumns(columns), 'en');
const open = { isCollapsed: () => false, isExpanded: () => false };
const describeEntry = (entry: TaskListEntry) => {
  if (entry.kind === 'task') return entry.task.id;
  return entry.kind === 'group' ? entry.group.label : `+${entry.hidden}`;
};

test('orders groups by board position and keeps the given order inside a group', () => {
  const ordered = orderByGroup([task(1, { productColumnId: 2 }), task(3), task(2)], byColumn);
  expect(ordered.map(item => item.id)).toEqual([3, 2, 1]);
  expect(orderByGroup(ordered, null)).toBe(ordered);
});

test('puts high priorities first and unassigned work last', () => {
  const byPriority = createGroupResolver('priority', new Map(), 'en');
  expect(orderByGroup([task(1), task(2, { priority: 'critical' })], byPriority).map(item => item.id)).toEqual([2, 1]);
  const byAssignee = createGroupResolver('assignee', new Map(), 'en');
  expect(orderByGroup([task(1), task(2, { assignee: 'Zoe' })], byAssignee).map(item => item.id)).toEqual([2, 1]);
});

test('sums tasks and story points per group', () => {
  const totals = sumGroups([task(1, { storyPoints: 3 }), task(2), task(3, { productColumnId: 2 })], byColumn);
  expect(totals.get('c:1')).toEqual({ count: 2, points: 3 });
  expect(totals.get('c:2')).toEqual({ count: 1, points: 0 });
  expect(sumGroups([task(1)], null).size).toBe(0);
});

test('shortens long groups and keeps only the header of collapsed ones', () => {
  const tasks = [...Array.from({ length: 12 }, (_, index) => task(index + 1)), task(20, { productColumnId: 2 })];
  const isCollapsed = (group: TaskListGroup) => group.collapsedByDefault;
  const short = buildListEntries(tasks, byColumn, { ...open, isCollapsed });
  expect(short.taskCount).toBe(10);
  expect(short.list.map(describeEntry)).toEqual(['To do', 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, '+2', 'Done']);
  const full = buildListEntries(tasks, byColumn, { isCollapsed, isExpanded: () => true });
  expect(full.taskCount).toBe(12);
  expect(full.list).toHaveLength(15);
});

test('repeats the header of a group cut by a page break and ends with trailing collapsed groups', () => {
  const tasks = [task(1), task(2), task(3), task(9, { productColumnId: 2 })];
  const isCollapsed = (group: TaskListGroup) => group.collapsedByDefault;
  const { list } = buildListEntries(tasks, byColumn, { ...open, isCollapsed });
  const page = (start: number, end: number, isLast: boolean) =>
    selectPageEntries(list, { start, end, isLast }, isCollapsed).map(describeEntry);
  expect(page(0, 2, false)).toEqual(['To do', 1, 2]);
  expect(page(2, 3, true)).toEqual(['To do', 3, 'Done']);
});
