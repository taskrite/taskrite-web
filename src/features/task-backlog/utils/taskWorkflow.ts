import type { TaskItem } from '@/features/task-management';
import type { ProductColumn } from '../types';

export function findTaskColumn(task: TaskItem, columns: ProductColumn[]): ProductColumn | null {
  return (
    columns.find(column =>
      task.productColumnId != null ? column.id === task.productColumnId : column.columnName === task.status,
    ) ?? null
  );
}

/** A task is done when its column is; without a known column only released work counts. */
export function isTaskDone(task: TaskItem, columns: ProductColumn[]): boolean {
  const column = findTaskColumn(task, columns);
  return column ? column.status === 'done' : task.status === 'production';
}

type WorkflowTone = 'success' | 'warning' | 'info' | 'neutral';

const WORKFLOW_TONES: Record<string, WorkflowTone> = {
  done: 'success',
  production: 'success',
  review: 'warning',
  'ready-to-deploy': 'warning',
  'in-progress': 'info',
  inprogress: 'info',
};

/** Pill colour for a board column status (todo / in progress / review / done). */
export const workflowTone = (status?: string | null): WorkflowTone =>
  WORKFLOW_TONES[String(status ?? '').toLowerCase()] ?? 'neutral';
