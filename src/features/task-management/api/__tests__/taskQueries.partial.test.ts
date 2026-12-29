import type { TaskItem } from '../taskData';
import { isPartialTaskSummary, markPartialTaskSummary } from '../taskQueries';

test('partial board snapshots are flagged without changing the visible array', () => {
  const items = [{ id: 1 }, { id: 2 }] as TaskItem[];
  const partial = markPartialTaskSummary(items, 900);
  expect(isPartialTaskSummary(partial)).toBe(true);
  expect(isPartialTaskSummary(items)).toBe(false);
  expect(Object.keys(partial)).toEqual(['0', '1']);
  expect(JSON.parse(JSON.stringify(partial))).toEqual(items);
  expect(isPartialTaskSummary(undefined)).toBe(false);
});
