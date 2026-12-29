import {
  buildDeadlineTimeline,
  deliveryState,
  indexTaskColumns,
  sortWorkspaceTasks,
  type TaskListSortKey,
} from '../taskViewModels';
import type { Task, ProductColumn } from '../../types';
function legacy(tasks: Task[], columns: ProductColumn[], key: TaskListSortKey, direction: 'asc' | 'desc') {
  const rank = { critical: 4, high: 3, medium: 2, low: 1 };
  return [...tasks].sort((first, second) => {
    const aCol = columns.find(column => column.id === first.productColumnId),
      bCol = columns.find(column => column.id === second.productColumnId);
    const values = {
      title: [first.title.toLowerCase(), second.title.toLowerCase()],
      status: [aCol?.status ?? first.status, bCol?.status ?? second.status],
      priority: [rank[first.priority], rank[second.priority]],
      assignee: [(first.assignee || '').toLowerCase(), (second.assignee || '').toLowerCase()],
      dueDate: [first.dueDate || '9999-12-31', second.dueDate || '9999-12-31'],
      storyPoints: [first.storyPoints ?? 0, second.storyPoints ?? 0],
    };
    const [a, b] = values[key],
      result = a > b ? 1 : a < b ? -1 : 0;
    return direction === 'asc' ? result : -result;
  });
}
const columns = [
  { id: 1, status: 'done' },
  { id: 1, status: 'todo' },
  { id: 2, status: 'review' },
  { id: NaN, status: 'done' },
] as ProductColumn[];
const tasks = Array.from({ length: 100 }, (_, i) => ({
  id: i,
  title: 'Task ' + (i % 7),
  priority: (['high', 'low', 'medium'] as const)[i % 3],
  status: 'todo',
  assignee: i % 2 ? 'Alice' : '',
  dueDate: i % 3 ? '2026-11-14' : '',
  storyPoints: i % 4,
  productColumnId: i % 5 === 0 ? NaN : (i % 3) + 1,
})) as Task[];
test.each(['title', 'status', 'priority', 'assignee', 'dueDate', 'storyPoints'] as TaskListSortKey[])(
  '%s sort preserves both directions, ties, missing columns, duplicate IDs and NaN',
  key => {
    for (const direction of ['asc', 'desc'] as const)
      expect(sortWorkspaceTasks(tasks, indexTaskColumns(columns), key, direction)).toEqual(
        legacy(tasks, columns, key, direction),
      );
    expect(tasks[0].id).toBe(0);
  },
);
test('10000-task title sort eliminates per-comparison column scans', () => {
  let reads = 0;
  const cols = Array.from({ length: 100 }, (_, i) => ({
    get id() {
      reads++;
      return i;
    },
    status: 'todo',
  })) as ProductColumn[];
  const rows = Array.from({ length: 10000 }, (_, i) => ({
    ...tasks[i % 100],
    id: i,
    title: 'Task ' + (10000 - i),
    productColumnId: i % 100,
  }));
  const { performance } = jest.requireActual('perf_hooks');
  let start = performance.now();
  const before = legacy(rows, cols, 'title', 'asc'),
    beforeMs = performance.now() - start,
    beforeReads = reads;
  reads = 0;
  start = performance.now();
  const after = sortWorkspaceTasks(rows, indexTaskColumns(cols), 'title', 'asc'),
    afterMs = performance.now() - start;
  expect(after).toEqual(before);
  expect(reads).toBe(300);
  expect(beforeReads).toBeGreaterThan(1000000);
  console.info(
    JSON.stringify({ benchmark: 'phase4-list-sort', count: 10000, beforeReads, afterReads: reads, beforeMs, afterMs }),
  );
});
test('timeline keeps full day extent, stable equal-date ordering and excludes only invalid/undated rows', () => {
  const today = new Date(2026, 10, 14).getTime();
  const rows = [
    { id: 1, dueDate: '2026-11-01T00:00:00Z' },
    { id: 2, dueDate: '2026-12-01' },
    { id: 3, dueDate: '2026-11-01' },
    { id: 4, dueDate: 'invalid' },
    { id: 5, dueDate: '' },
  ].map(task => ({
    ...tasks[0],
    ...task,
    get createdAt(): string {
      throw Error('Unused date must not be parsed');
    },
  }));
  const result = buildDeadlineTimeline(rows, today, { startDate: '2026-11-09', endDate: '2026-11-20' });
  expect(result.datedTasks.map(entry => entry.task.id)).toEqual([1, 3, 2]);
  expect(result.days[0]).toEqual(new Date(2026, 9, 31));
  expect(result.days[result.dayCount - 1]).toEqual(new Date(2026, 11, 2));
  expect(result.index(result.datedTasks[0].dueTime)).toBe(1);
  expect(result.todayIndex).toBe(14);
  expect([result.sprintStartIndex, result.sprintEndIndex]).toEqual([9, 20]);
});
test('delivery state marks done, overdue, due within two days and planned work', () => {
  const today = new Date(2026, 11, 7).getTime(),
    day = 86_400_000;
  expect(deliveryState(today - day, today, true)).toBe('done');
  expect(deliveryState(today - day, today, false)).toBe('overdue');
  expect(deliveryState(today + 2 * day, today, false)).toBe('soon');
  expect(deliveryState(today + 3 * day, today, false)).toBe('planned');
});
