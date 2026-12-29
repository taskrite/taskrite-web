import { useCallback, useRef, type Dispatch, type SetStateAction } from 'react';
import { buildTaskOrderRanks, reorderTasks, type TaskOrderRank } from '../../api/taskApi';
import type { Task } from '../../types';

/** Where a dragged card was released inside a column: before a card, after a card, or (neither) at the end. */
export type TaskDropPosition = { beforeTaskId?: number | null; afterTaskId?: number | null };

const ROW_SELECTOR = '[data-virtual-row]';

/** Stable: ranked cards first by rank, unranked cards keep their incoming (server) order after them. */
export function sortByBoardRank(tasks: Task[]): Task[] {
  if (!tasks.some(task => task.boardRank != null)) return tasks;
  return tasks
    .map((task, index) => ({ task, index }))
    .sort((a, b) => {
      const left = a.task.boardRank,
        right = b.task.boardRank;
      if (left != null && right != null && left !== right) return left - right;
      if (left != null && right == null) return -1;
      if (left == null && right != null) return 1;
      return a.index - b.index;
    })
    .map(entry => entry.task);
}

export function orderColumnBuckets(grouped: Record<number, Task[]>): Record<number, Task[]> {
  const ordered: Record<number, Task[]> = {};
  for (const key of Object.keys(grouped)) ordered[Number(key)] = sortByBoardRank(grouped[Number(key)]);
  return ordered;
}

/** New id order for a column after moving `movedId` to `position`. Returns null when nothing changes. */
export function computeColumnOrder(
  columnTaskIds: number[],
  movedId: number,
  position: TaskDropPosition,
): number[] | null {
  const rest = columnTaskIds.filter(id => id !== movedId);
  let index = rest.length;
  if (position.beforeTaskId != null && rest.includes(position.beforeTaskId))
    index = rest.indexOf(position.beforeTaskId);
  else if (position.afterTaskId != null && rest.includes(position.afterTaskId))
    index = rest.indexOf(position.afterTaskId) + 1;
  const next = [...rest.slice(0, index), movedId, ...rest.slice(index)];
  return next.length === columnTaskIds.length && next.every((id, i) => id === columnTaskIds[i]) ? null : next;
}

/** Hit-test the mounted cards of a column body against the pointer's vertical position. */
export function resolveDropPosition(
  container: Element,
  clientY: number,
  draggedTaskId: number | null,
): TaskDropPosition {
  const rows = Array.from(container.querySelectorAll<HTMLElement>(ROW_SELECTOR)).filter(
    row => Number(row.dataset.virtualRow) !== draggedTaskId,
  );
  for (const row of rows) {
    const rect = row.getBoundingClientRect();
    if (clientY < rect.top + rect.height / 2) return { beforeTaskId: Number(row.dataset.virtualRow) };
  }
  const last = rows[rows.length - 1];
  return last ? { afterTaskId: Number(last.dataset.virtualRow) } : {};
}

/** Marks the insertion point on the mounted rows; returns a cleanup function. */
export function markDropPosition(container: Element, position: TaskDropPosition | null) {
  container.querySelectorAll('[data-drop-before],[data-drop-after]').forEach(row => {
    row.removeAttribute('data-drop-before');
    row.removeAttribute('data-drop-after');
  });
  if (!position) return;
  const id = position.beforeTaskId ?? position.afterTaskId;
  if (id == null) return;
  const row = container.querySelector(`${ROW_SELECTOR}[data-virtual-row="${id}"]`);
  row?.setAttribute(position.beforeTaskId != null ? 'data-drop-before' : 'data-drop-after', '');
}

export function applyBoardRanks(tasks: Task[], ranks: TaskOrderRank[]): Task[] {
  if (ranks.length === 0) return tasks;
  const byId = new Map(ranks.map(rank => [rank.taskId, rank.rank]));
  let changed = false;
  const next = tasks.map(task => {
    const rank = byId.get(task.id);
    if (rank === undefined || task.boardRank === rank) return task;
    changed = true;
    return { ...task, boardRank: rank };
  });
  return changed ? next : tasks;
}

type UseTaskBoardOrderingOptions = {
  productId: number | null | undefined;
  /** Latest sprint-scoped, unfiltered tasks of a column in display order. */
  getColumnTasks: (columnId: number) => Task[];
  setTasks: Dispatch<SetStateAction<Task[]>>;
  onError: (error: unknown) => void;
};

/**
 * Persists manual order inside a board column. Ranks are written optimistically and rolled back
 * (only for the ids this request touched) when the server refuses the order.
 */
export function useTaskBoardOrdering({ productId, getColumnTasks, setTasks, onError }: UseTaskBoardOrderingOptions) {
  const sequence = useRef(0);
  return useCallback(
    async (taskId: number, columnId: number, position: TaskDropPosition) => {
      if (!productId) return;
      const columnTasks = getColumnTasks(columnId);
      const ids = columnTasks.map(task => task.id);
      if (!ids.includes(taskId)) ids.push(taskId);
      const nextOrder = computeColumnOrder(ids, taskId, position);
      if (!nextOrder) return;

      const previous = new Map(columnTasks.map(task => [task.id, task.boardRank]));
      const optimistic = buildTaskOrderRanks(nextOrder);
      const requestId = ++sequence.current;
      setTasks(current => applyBoardRanks(current, optimistic));
      try {
        const saved = await reorderTasks({ productId, scope: 'board', taskIds: nextOrder, movedTaskId: taskId });
        if (requestId === sequence.current) setTasks(current => applyBoardRanks(current, saved));
      } catch (error) {
        if (requestId === sequence.current) {
          setTasks(current =>
            current.map(task =>
              previous.has(task.id) || task.id === taskId
                ? { ...task, boardRank: previous.get(task.id) ?? null }
                : task,
            ),
          );
        }
        onError(error);
      }
    },
    [getColumnTasks, onError, productId, setTasks],
  );
}
