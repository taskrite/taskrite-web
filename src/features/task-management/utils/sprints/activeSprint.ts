import type { SprintItem, TaskItem } from '../../api/taskData';
import type { ProductColumn } from '../../types';
import { isColumnDoneLike } from '../taskDisplay';

/** A task is done when its board column's workflow status is "done". */
export function isSprintTaskDone(task: TaskItem, columns: ProductColumn[]): boolean {
  const column = columns.find(item =>
    task.productColumnId != null ? item.id === task.productColumnId : item.columnName === task.status,
  );
  return column ? column.status === 'done' : isColumnDoneLike({ columnName: task.status });
}

/** Planned sprints of the same product that start after this one, earliest first. */
export function carryOverTargets(sprint: SprintItem, sprints: SprintItem[]): SprintItem[] {
  return sprints
    .filter(
      candidate =>
        candidate.id !== sprint.id &&
        candidate.productId === sprint.productId &&
        candidate.status === 'planned' &&
        (!sprint.endDate || !candidate.startDate || candidate.startDate > sprint.endDate),
    )
    .sort((a, b) => (a.startDate ?? '').localeCompare(b.startDate ?? ''));
}
