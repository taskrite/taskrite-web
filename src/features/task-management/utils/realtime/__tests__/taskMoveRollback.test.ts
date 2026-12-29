import { rollbackOptimisticTaskMove } from '../taskManagementStateUtils';
import type { Task } from '@/features/task-management/types';
const original = {
  id: 1,
  productColumnId: 10,
  branchName: null,
  title: 'original',
  updatedAt: '2026-10-24T08:00:00Z',
} as Task;
test('failed move restores only its own column/branch and retains unrelated changes', () => {
  const current = {
    ...original,
    productColumnId: 20,
    branchName: 'attempt',
    title: 'edited',
    comments: [{ id: 3 }] as any,
  };
  const rolled = rollbackOptimisticTaskMove(current, original, 20, 'attempt');
  expect(rolled.productColumnId).toBe(10);
  expect(rolled.branchName).toBeNull();
  expect(rolled.title).toBe('edited');
  expect(rolled.comments).toBe(current.comments);
});
test.each([{ productColumnId: 30 }, { branchName: 'newer' }, { updatedAt: '2026-10-24T09:00:00Z' }, { id: 2 }])(
  'does not overwrite superseding state %j',
  change => {
    const current = { ...original, productColumnId: 20, ...change };
    expect(rollbackOptimisticTaskMove(current, original, 20, null)).toBe(current);
  },
);
test('a newer committed state in the attempted column is preserved', () => {
  const current = { ...original, productColumnId: 20, updatedAt: '2026-10-24T08:00:01Z' };
  expect(rollbackOptimisticTaskMove(current, original, 20, null)).toBe(current);
});
test('undefined and null branch represent the same unbranched move', () => {
  const current = { ...original, productColumnId: 20, branchName: undefined };
  expect(rollbackOptimisticTaskMove(current, original, 20, null).productColumnId).toBe(10);
});
