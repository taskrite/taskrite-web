import { rollbackOptimisticTaskMove } from '../taskManagementStateUtils';
import type { Task } from '@/features/task-management/types';

test('characterization: two overlapping failed optimistic snapshots can restore an uncommitted column', () => {
  const canonical = { id: 1, productColumnId: 10, branchName: null, updatedAt: '2026-10-24T00:00:00Z' } as Task;
  const firstOptimistic = { ...canonical, productColumnId: 20 };
  const secondOptimistic = { ...firstOptimistic, productColumnId: 30 };
  const firstFailed = rollbackOptimisticTaskMove(secondOptimistic, canonical, 20, null);
  const bothFailed = rollbackOptimisticTaskMove(firstFailed, firstOptimistic, 30, null);
  expect(bothFailed.productColumnId).toBe(20); // Neither request committed column 20.
  expect(bothFailed.productColumnId).not.toBe(canonical.productColumnId);
});
