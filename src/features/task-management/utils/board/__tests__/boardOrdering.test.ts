import {
  applyBoardRanks,
  computeColumnOrder,
  markDropPosition,
  resolveDropPosition,
  sortByBoardRank,
} from '../boardOrdering';
import { buildTaskOrderRanks, toTaskOrderRanks } from '@/features/task-management/api/taskApi';
import { mergeRealtimeTaskUpdate } from '../../realtime/taskManagementStateUtils';
import type { Task } from '@/features/task-management/types';

const task = (id: number, boardRank?: number | null) => ({ id, title: `T${id}`, boardRank }) as unknown as Task;

describe('board ordering', () => {
  test('ranked cards sort first, unranked keep server order', () => {
    const sorted = sortByBoardRank([task(1), task(2, 2), task(3), task(4, 1)]);
    expect(sorted.map(t => t.id)).toEqual([4, 2, 1, 3]);
    const untouched = [task(5), task(6)];
    expect(sortByBoardRank(untouched)).toBe(untouched);
  });

  test('computes insertion before, after and at the end; no-op returns null', () => {
    expect(computeColumnOrder([1, 2, 3, 4], 4, { beforeTaskId: 2 })).toEqual([1, 4, 2, 3]);
    expect(computeColumnOrder([1, 2, 3, 4], 1, { afterTaskId: 3 })).toEqual([2, 3, 1, 4]);
    expect(computeColumnOrder([1, 2, 3], 1, {})).toEqual([2, 3, 1]);
    expect(computeColumnOrder([1, 2, 3], 2, { beforeTaskId: 3 })).toBeNull();
    expect(computeColumnOrder([1, 2, 3], 9, { beforeTaskId: 99 })).toEqual([1, 2, 3, 9]);
  });

  test('hit-tests mounted rows and marks the insertion point', () => {
    const body = document.createElement('div');
    [1, 2, 3].forEach((id, index) => {
      const row = document.createElement('div');
      row.dataset.virtualRow = String(id);
      row.getBoundingClientRect = () => ({ top: index * 100, height: 100, bottom: index * 100 + 100 }) as DOMRect;
      body.appendChild(row);
    });
    expect(resolveDropPosition(body, 30, null)).toEqual({ beforeTaskId: 1 });
    expect(resolveDropPosition(body, 160, null)).toEqual({ beforeTaskId: 3 });
    expect(resolveDropPosition(body, 260, null)).toEqual({ afterTaskId: 3 });
    expect(resolveDropPosition(body, 30, 1)).toEqual({ beforeTaskId: 2 });
    markDropPosition(body, { beforeTaskId: 2 });
    expect(body.querySelector('[data-drop-before]')?.getAttribute('data-virtual-row')).toBe('2');
    markDropPosition(body, null);
    expect(body.querySelector('[data-drop-before],[data-drop-after]')).toBeNull();
  });

  test('ranks follow the server rule and survive realtime task merges', () => {
    expect(buildTaskOrderRanks([7, 5], 10)).toEqual([
      { taskId: 7, rank: 11 },
      { taskId: 5, rank: 12 },
    ]);
    expect(
      toTaskOrderRanks({
        Ranks: [
          { TaskId: 3, Rank: 1 },
          { taskId: 0, rank: 2 },
        ],
      }),
    ).toEqual([{ taskId: 3, rank: 1 }]);
    const ranked = applyBoardRanks([task(1), task(2)], [{ taskId: 2, rank: 1 }]);
    expect(ranked[1].boardRank).toBe(1);
    const merged = mergeRealtimeTaskUpdate(ranked[1], {
      ...task(2),
      boardRank: undefined,
      comments: [],
      attachments: [],
    } as Task);
    expect(merged.boardRank).toBe(1);
  });
});
