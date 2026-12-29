import type { Task } from '../../types';
import { taskKey } from '../taskKey';

export function sanitizeBranchSegment(value: string) {
  return value
    .replace(/ı/g, 'i')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function buildDefaultBranchName(
  task: Pick<Task, 'id' | 'sprintName' | 'sprints'>,
  currentSprintName?: string | null,
) {
  const sprintName =
    task.sprintName || (Array.isArray(task.sprints) ? task.sprints[0]?.name : null) || currentSprintName || 'backlog';
  const branchPrefix = sanitizeBranchSegment(sprintName) || 'backlog';
  return `${branchPrefix}-${task.id}`;
}

const MAX_BRANCH_SUFFIX = 48;

/**
 * Branch name a developer can paste into `git switch -c`: the visible task key plus a short slug of the
 * title, e.g. "mob-345-fix-login-timeout". Git tools then link the branch to the task by its key.
 * The slug is cut on a word boundary so the name stays readable.
 */
export function suggestTaskBranchName(task: Pick<Task, 'id' | 'title' | 'productId'>): string {
  const key = sanitizeBranchSegment(taskKey(task.id, task.productId)) || String(task.id);
  let slug = sanitizeBranchSegment(task.title ?? '');
  if (slug.length > MAX_BRANCH_SUFFIX) {
    const cut = slug.slice(0, MAX_BRANCH_SUFFIX + 1);
    const boundary = cut.lastIndexOf('-');
    slug = (boundary > 0 ? cut.slice(0, boundary) : cut.slice(0, MAX_BRANCH_SUFFIX)).replace(/-+$/g, '');
  }
  return slug ? `${key}-${slug}` : key;
}
