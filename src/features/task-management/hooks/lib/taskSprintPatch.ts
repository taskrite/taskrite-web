import type { SprintItem } from '../../api/taskData';
import type { Task } from '../../types';

/** Sprint ids as they are saved: each once, newest sprint first. */
export const normalizeSprintIds = (sprintIds: number[]) =>
  Array.from(new Set(sprintIds)).sort((first, second) => second - first);

/** The task's sprint fields after its sprints were saved; the active sprint counts as its primary one. */
export function buildSprintPatch(
  task: Pick<Task, 'sprintRevision'>,
  sprintIds: number[],
  sprints: SprintItem[],
  currentSprintId: number | undefined,
) {
  const sprintItems = sprintIds
    .map(sprintId => sprints.find(sprint => sprint.id === sprintId))
    .filter(sprint => sprint !== undefined)
    .map(({ id, name }) => ({ id, name, isCurrent: id === currentSprintId }));
  const primarySprint = sprintItems.find(sprint => sprint.isCurrent) ?? sprintItems[0] ?? null;
  return {
    sprintRevision: (task.sprintRevision ?? 0) + 1,
    sprintId: primarySprint?.id ?? null,
    sprintName: primarySprint?.name ?? null,
    sprintIds,
    sprints: sprintItems,
  } satisfies Partial<Task>;
}
