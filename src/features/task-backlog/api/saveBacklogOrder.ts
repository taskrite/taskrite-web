import type { TaskItem } from '@/features/task-management';
import { reorderTasks } from '@/features/task-management/api/taskApi';

/**
 * One request per reorder: ranks live in TaskOrderRanks (scope "backlog"), so no task revision is bumped
 * and no per-task PUT can half-commit.
 */
export async function saveBacklogOrder({
  productId,
  tasks,
  movedTaskId,
  offset = 0,
  isCurrent,
}: {
  productId: number;
  /** The visible list in its new order. */
  tasks: TaskItem[];
  movedTaskId: number;
  /** Tasks on the pages before this list. */
  offset?: number;
  isCurrent: () => boolean;
}): Promise<void> {
  await reorderTasks({ productId, scope: 'backlog', taskIds: tasks.map(task => task.id), offset, movedTaskId });
  if (!isCurrent()) throw new Error('Task scope expired');
}
