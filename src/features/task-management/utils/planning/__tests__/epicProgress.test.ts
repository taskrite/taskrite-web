import { buildEpicOverview, epicOptionsFromTasks, isTaskDone, summarizeEpic } from '../epicProgress';
import type { TaskItem } from '@/features/task-management/api/taskData';

const columns = [
  { id: 1, status: 'todo' as const },
  { id: 2, status: 'done' as const },
];
const task = (id: number, extra: Partial<TaskItem> = {}) =>
  ({
    id,
    productId: 1,
    title: `Task ${id}`,
    status: 'todo',
    priority: 'medium',
    productColumnId: 1,
    ...extra,
  }) as TaskItem;

test('a task is done when its column is a done column, or production without a known column', () => {
  expect(isTaskDone(task(1, { productColumnId: 2 }), columns)).toBe(true);
  expect(isTaskDone(task(1, { productColumnId: 1 }), columns)).toBe(false);
  expect(isTaskDone(task(1, { productColumnId: 99, status: 'production' }), columns)).toBe(true);
});

test('progress follows story points when every child is estimated', () => {
  const progress = summarizeEpic(
    [task(1, { storyPoints: 3, productColumnId: 2 }), task(2, { storyPoints: 5 })],
    columns,
  );
  expect(progress).toEqual({ total: 2, done: 1, points: 8, donePoints: 3, unestimated: 0, percent: 38 });
});

test('progress falls back to the task count when some work is unestimated', () => {
  const progress = summarizeEpic([task(1, { storyPoints: 8, productColumnId: 2 }), task(2), task(3)], columns);
  expect(progress.percent).toBe(33);
  expect(progress.unestimated).toBe(2);
});

test('an empty epic has no progress', () => {
  expect(summarizeEpic([], columns)).toMatchObject({ total: 0, percent: 0 });
});

test('the overview lists open epics first with their children', () => {
  const tasks = [
    task(10, { taskType: 'epic', title: 'Zeta' }),
    task(11, { taskType: 'epic', title: 'Alpha', productColumnId: 2 }),
    task(12, { taskType: 'epic', title: 'Beta' }),
    task(1, { parentTaskId: 10 }),
    task(2, { parentTaskId: 10, productColumnId: 2 }),
    task(3, { parentTaskId: 12 }),
    task(4),
  ];
  const overview = buildEpicOverview(tasks, columns);
  expect(overview.map(item => item.epic.title)).toEqual(['Beta', 'Zeta', 'Alpha']);
  expect(overview[1].children.map(child => child.id)).toEqual([1, 2]);
  expect(overview[1].progress.percent).toBe(50);
  expect(overview[2].done).toBe(true);
});

test('epic options come from the tasks that reference an epic', () => {
  expect(
    epicOptionsFromTasks([
      { parentTaskId: 5, parentTaskTitle: 'Payments' },
      { parentTaskId: 5, parentTaskTitle: 'Payments' },
      { parentTaskId: 3, parentTaskTitle: ' ' },
      { parentTaskId: null },
    ]),
  ).toEqual([
    { id: 3, title: '#3' },
    { id: 5, title: 'Payments' },
  ]);
});
