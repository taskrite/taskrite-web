import { createTaskMoveQueue } from '../taskMoveQueue';
import { rollbackOptimisticTaskMove } from '../../realtime/taskManagementStateUtils';
import type { Task } from '@/features/task-management/types';
const deferred = () => {
  let resolve!: () => void;
  const promise = new Promise<void>(yes => {
    resolve = yes;
  });
  return { promise, resolve };
};
test.each(['FF', 'FS', 'SF', 'SS'])('serial moves use committed baselines for %s', async mode => {
  const queue = createTaskMoveQueue();
  let server = 10,
    ui = 10;
  const baselines: number[] = [];
  const gate = deferred();
  const move = (column: number, index: number) =>
    queue.run('scope:task', async () => {
      const canonical = server;
      baselines.push(canonical);
      ui = column;
      if (index === 0) await gate.promise;
      if (mode[index] === 'F') {
        ui = canonical;
        throw new Error('failure');
      }
      server = column;
    });
  const one = move(20, 0).catch(() => {}),
    two = move(30, 1).catch(() => {});
  await Promise.resolve();
  expect(baselines).toEqual([10]);
  gate.resolve();
  await Promise.all([one, two]);
  expect(baselines).toEqual([10, mode[0] === 'S' ? 20 : 10]);
  expect(ui).toBe(server);
  expect(server).toBe(mode[1] === 'S' ? 30 : mode[0] === 'S' ? 20 : 10);
});
test('different tasks do not block one another', async () => {
  const queue = createTaskMoveQueue(),
    gate = deferred();
  let other = false;
  const first = queue.run('one', () => gate.promise);
  await queue.run('two', async () => {
    other = true;
  });
  expect(other).toBe(true);
  gate.resolve();
  await first;
});
test('queued scope is rechecked before work and stale intents can be discarded', async () => {
  const queue = createTaskMoveQueue(),
    gate = deferred();
  let scope = 1,
    writes = 0;
  const first = queue.run('task', () => gate.promise);
  const queued = queue.run('task', async () => {
    if (scope === 1) writes++;
  });
  scope = 2;
  gate.resolve();
  await Promise.all([first, queued]);
  expect(writes).toBe(0);
});
test.each([undefined, '2026-10-24T10:00:00Z'])('rollback retains the actual local baseline marker %s', updatedAt => {
  const rest = { id: 1, productColumnId: 10, branchName: null, updatedAt: '2026-10-24T07:00:00' } as Task;
  const local = { ...rest, updatedAt };
  const baseline = { ...rest, updatedAt: local.updatedAt };
  const optimistic = { ...local, productColumnId: 20 };
  expect(rollbackOptimisticTaskMove(optimistic, baseline, 20, null).productColumnId).toBe(10);
  const newer = { ...optimistic, productColumnId: 30, updatedAt: '2026-10-24T11:00:00Z' };
  expect(rollbackOptimisticTaskMove(newer, baseline, 20, null)).toBe(newer);
});
