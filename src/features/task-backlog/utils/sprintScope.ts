import type { SprintItem, TaskItem } from '@/features/task-management/api/taskData';

/**
 * Scope creep: work that joined a sprint after it started. The server records when a task joined each
 * sprint (UTC); the sprint start is a calendar date, so anything added on a later local day counts.
 * Work added on the start day itself is planning, not creep.
 */
type ScopeSprint = Pick<SprintItem, 'id' | 'status' | 'startDate'>;
type ScopeTask = Pick<TaskItem, 'sprints' | 'storyPoints'>;

const dateOnly = (value: string) => value.slice(0, 10);

/** Timestamps without an offset are UTC on this API. */
export function parseServerUtc(iso: string): Date | null {
  const date = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? iso : `${iso}Z`);
  return Number.isFinite(date.getTime()) ? date : null;
}

function localDay(iso: string): string | null {
  const date = parseServerUtc(iso);
  if (!date) return null;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function addedToSprintAt(task: ScopeTask, sprintId: number): string | null {
  return task.sprints?.find(sprint => sprint.id === sprintId)?.addedAt ?? null;
}

export function isAddedAfterSprintStart(task: ScopeTask, sprint: ScopeSprint | null | undefined): boolean {
  if (!sprint?.startDate || (sprint.status !== 'active' && sprint.status !== 'completed')) return false;
  const added = addedToSprintAt(task, sprint.id);
  const day = added ? localDay(added) : null;
  return day !== null && day > dateOnly(sprint.startDate);
}

export function sprintScopeChange(
  tasks: readonly ScopeTask[],
  sprint: ScopeSprint | null | undefined,
): { count: number; points: number } {
  let count = 0,
    points = 0;
  for (const task of tasks) {
    if (!isAddedAfterSprintStart(task, sprint)) continue;
    count++;
    points += task.storyPoints ?? 0;
  }
  return { count, points };
}
