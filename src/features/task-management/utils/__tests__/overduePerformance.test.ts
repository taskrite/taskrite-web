import { countOpenOverdueTasks, extractDateOnly, isColumnDoneLike } from '../taskDisplay';
const legacy = (tasks: any[], columns: any[], today: string) =>
  tasks.filter(task => {
    if (!task.dueDate) return false;
    const column = columns.find(c => c.id === task.productColumnId) ?? null;
    if (isColumnDoneLike(column)) return false;
    const due = extractDateOnly(task.dueDate);
    return Boolean(due) && due < today;
  }).length;
test('10000-task counter preserves semantics with fewer column reads and no filtered task array', () => {
  let reads = 0;
  const columns = Array.from({ length: 100 }, (_, i) => ({
    get id() {
      reads++;
      return i;
    },
    status: i % 5 === 0 ? 'done' : 'todo',
  }));
  const tasks = Array.from({ length: 10000 }, (_, i) => ({
    productColumnId: i % 100,
    dueDate: i % 3 === 0 ? null : '2026-01-01',
  }));
  const { performance } = jest.requireActual('perf_hooks');
  let start = performance.now();
  const before = legacy(tasks, columns, '2026-11-14'),
    beforeMs = performance.now() - start,
    beforeReads = reads;
  reads = 0;
  start = performance.now();
  const after = countOpenOverdueTasks(tasks, columns, '2026-11-14'),
    afterMs = performance.now() - start;
  expect(after).toBe(before);
  expect(reads).toBeLessThan(301);
  expect(beforeReads).toBeGreaterThan(300000);
  console.info(
    JSON.stringify({
      benchmark: '10000-task-overdue',
      beforeMs,
      afterMs,
      beforeColumnReads: beforeReads,
      afterColumnReads: reads,
      count: after,
    }),
  );
});
test('duplicate IDs retain first match; NaN IDs never match; absent columns and custom done policy are preserved', () => {
  const columns = [
    { id: 1, status: 'done' },
    { id: 1, status: 'todo' },
    { id: NaN, status: 'done' },
  ];
  const tasks = [
    { productColumnId: 1, dueDate: '2026-01-01' },
    { productColumnId: NaN, dueDate: '2026-01-01' },
    { productColumnId: 9, dueDate: '2026-01-01' },
  ];
  expect(countOpenOverdueTasks(tasks, columns, '2026-11-14')).toBe(legacy(tasks, columns, '2026-11-14'));
  expect(countOpenOverdueTasks(tasks, columns, '2026-11-14', () => true)).toBe(0);
});
