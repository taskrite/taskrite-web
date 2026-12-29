import type { SprintItem, TaskItem } from '@/features/task-management';

export function getTaskSprintIds(task: TaskItem): number[] {
  if (Array.isArray(task.sprintIds) && task.sprintIds.length > 0) return task.sprintIds;
  if (Array.isArray(task.sprints) && task.sprints.length > 0) return task.sprints.map(sprint => sprint.id);
  return task.sprintId ? [task.sprintId] : [];
}

/** Sprint references as a task carries them; ids the product does not know are dropped. */
export function toTaskSprints(sprintIds: number[], sprints: SprintItem[]) {
  return sprintIds
    .map(sprintId => sprints.find(sprint => sprint.id === sprintId))
    .filter((sprint): sprint is SprintItem => Boolean(sprint))
    .map(sprint => ({ id: sprint.id, name: sprint.name, isCurrent: sprint.status === 'active' }));
}

/** Unique ids, newest sprint first: the order the API stores. */
export const normalizeSprintIds = (sprintIds: number[]) => Array.from(new Set(sprintIds)).sort((a, b) => b - a);

export const hasSameSprints = (left: number[], right: number[]) =>
  normalizeSprintIds(left).join(',') === normalizeSprintIds(right).join(',');

/** The task as it looks once it belongs to exactly these sprints; the active sprint becomes its primary one. */
export function withSprintIds(task: TaskItem, sprintIds: number[], sprints: SprintItem[]): TaskItem {
  const taskSprints = toTaskSprints(sprintIds, sprints);
  const primary = taskSprints.find(sprint => sprint.isCurrent) ?? taskSprints[0] ?? null;
  return {
    ...task,
    sprintId: primary?.id ?? null,
    sprintName: primary?.name ?? null,
    sprintIds,
    sprints: taskSprints,
  };
}
