import type { TaskItem } from '../../api/taskData';
import type { Task } from '../../types';

/** The workspace edits tags as one comma separated text; the API returns them as a list. */
export function toWorkspaceTask(detail: TaskItem): Task {
  return {
    ...detail,
    tags: Array.isArray(detail.tags) ? detail.tags.join(', ') : (detail.tags ?? ''),
  } as Task;
}
