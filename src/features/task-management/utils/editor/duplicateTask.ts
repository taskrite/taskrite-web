import type { CreateTaskPayload } from '../../api/taskApi';
import type { TaskItem } from '../../api/taskData';

const sprintIdsOf = (task: TaskItem) =>
  task.sprintIds?.length
    ? task.sprintIds
    : task.sprints?.length
      ? task.sprints.map(sprint => sprint.id)
      : task.sprintId
        ? [task.sprintId]
        : [];

/**
 * A new task with the same content and planning as the source: same column, sprints, assignee, estimate,
 * type, parent and acceptance criteria. Comments, history, time, subtasks and attachments stay with the original.
 */
export function buildDuplicateTaskPayload(task: TaskItem, productId: number, copySuffix: string): CreateTaskPayload {
  const title = `${task.title.trim()} ${copySuffix}`.slice(0, 200);
  return {
    productId,
    title,
    description: task.description ?? '',
    productColumnId: task.productColumnId ?? null,
    priority: task.priority,
    assignee: task.assignee ?? '',
    assigneeId: task.assigneeId ?? null,
    assigneePrincipalId: task.assigneePrincipalId ?? null,
    dueDate: task.dueDate || null,
    tags: (Array.isArray(task.tags) ? task.tags : (task.tags ?? '').split(','))
      .map(tag => String(tag).trim())
      .filter(Boolean),
    sprintIds: sprintIdsOf(task),
    storyPoints: task.storyPoints ?? null,
    taskType: task.taskType,
    parentTaskId: task.parentTaskId ?? null,
    acceptanceCriteria: task.acceptanceCriteria ?? null,
  };
}
