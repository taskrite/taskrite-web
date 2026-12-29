import { runBulkSprintMoves } from '../bulkSprintMoves';

test('bulk work continues after per-task failures and reports every outcome', async () => {
  const progress: Array<{ total: number; successful: number; failed: number; pending: number }> = [];
  const calls: number[] = [];
  const result = await runBulkSprintMoves(
    [1, 2, 3, 4],
    async id => {
      calls.push(id);
      if (id === 2 || id === 4) throw new Error(`failed ${id}`);
    },
    state => progress.push(state),
  );
  expect(calls).toEqual([1, 2, 3, 4]);
  expect(result.progress).toEqual({ total: 4, successful: 2, failed: 2, pending: 0 });
  expect(result.failures.map(({ item }) => item)).toEqual([2, 4]);
  expect(progress.map(({ pending }) => pending)).toEqual([4, 3, 2, 1, 0]);
});
