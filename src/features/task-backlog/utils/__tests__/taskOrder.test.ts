import type { TaskItem } from '@/features/task-management';
import { moveTaskTo, sortByBacklogRank, withBacklogRanks } from '../taskOrder';

const task = (id: number, extra: Partial<TaskItem> = {}) => ({ id, title: `Task ${id}`, ...extra }) as TaskItem;
const ids = (tasks: TaskItem[] | null) => tasks?.map(item => item.id);

describe('sortByBacklogRank', () => {
  it('uses the rank, then the older order field, then the title', () => {
    const tasks = [
      task(1, { title: 'b' }),
      task(2, { title: 'a' }),
      task(3, { backlogOrder: 2 }),
      task(4, { backlogRank: 1, backlogOrder: 9 }),
    ];
    expect(ids(sortByBacklogRank(tasks, 'en'))).toEqual([4, 3, 2, 1]);
    expect(ids(tasks)).toEqual([1, 2, 3, 4]);
  });
});

describe('moveTaskTo', () => {
  const tasks = [task(1), task(2), task(3)];

  it('takes the position of the target in both directions', () => {
    expect(ids(moveTaskTo(tasks, 1, 3))).toEqual([2, 3, 1]);
    expect(ids(moveTaskTo(tasks, 3, 1))).toEqual([3, 1, 2]);
    expect(ids(tasks)).toEqual([1, 2, 3]);
  });

  it('reports that there is nothing to move', () => {
    expect(moveTaskTo(tasks, 2, 2)).toBeNull();
    expect(moveTaskTo(tasks, 8, 1)).toBeNull();
    expect(moveTaskTo(tasks, 1, 8)).toBeNull();
  });
});

it('ranks a page after the pages before it', () => {
  expect(withBacklogRanks([task(1), task(2)]).map(item => item.backlogRank)).toEqual([1, 2]);
  expect(withBacklogRanks([task(1), task(2)], 20).map(item => item.backlogRank)).toEqual([21, 22]);
});
