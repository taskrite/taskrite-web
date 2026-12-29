import type { SprintItem, TaskItem } from '../../../api/taskData';
import type { ProductColumn } from '../../../types';
import { carryOverTargets, isSprintTaskDone } from '../activeSprint';

const sprint = (id: number, changes: Partial<SprintItem> = {}) =>
  ({ id, productId: 1, status: 'planned', ...changes }) as SprintItem;

test('offers only later planned sprints of the same product, earliest first', () => {
  const active = sprint(1, { status: 'active', endDate: '2026-05-10' });
  const targets = carryOverTargets(active, [
    active,
    sprint(2, { startDate: '2026-06-01' }),
    sprint(3, { startDate: '2026-05-11' }),
    sprint(4, { startDate: '2026-05-01' }),
    sprint(5, { startDate: '2026-05-20', productId: 9 }),
    sprint(6, { startDate: '2026-05-20', status: 'completed' }),
    sprint(7),
  ]);
  expect(targets.map(target => target.id)).toEqual([7, 3, 2]);
});

test('the workflow status of the column decides whether a task is done', () => {
  const columns = [
    { id: 1, columnName: 'shipped', status: 'done' },
    { id: 2, columnName: 'done', status: 'review' },
  ] as ProductColumn[];
  // Custom columns use their own name as the status, which the TaskStatus union does not list.
  const done = (task: { productColumnId?: number; status: string }) => isSprintTaskDone(task as TaskItem, columns);
  expect(done({ productColumnId: 1, status: 'todo' })).toBe(true);
  expect(done({ productColumnId: 2, status: 'done' })).toBe(false);
  expect(done({ status: 'shipped' })).toBe(true);
  expect(done({ productColumnId: 99, status: 'done' })).toBe(true);
});
