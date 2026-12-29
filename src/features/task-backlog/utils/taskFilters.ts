import type { TaskItem } from '@/features/task-management';
import { parsePickerDate } from '@/features/task-management/utils/taskDisplay';
import type { BacklogQueryState, BacklogSort } from './backlogNavigationState';
import { matchesReadinessFilter } from './backlogReadiness';

export type BacklogTaskFilters = Pick<
  BacklogQueryState,
  'search' | 'priority' | 'status' | 'assignee' | 'readiness' | 'sort'
>;

type IsDone = (task: TaskItem) => boolean;

/** True when tasks may be hidden. Sorting is not a filter: every task stays visible. */
export const hidesTasks = (filters: BacklogTaskFilters) =>
  Boolean(filters.search.trim()) ||
  filters.priority !== 'all' ||
  filters.status !== 'all' ||
  filters.assignee !== 'all' ||
  filters.readiness !== 'all';

/** True when the view differs from the plain, manually ordered backlog. */
export const hasActiveFilters = (filters: BacklogTaskFilters) => hidesTasks(filters) || filters.sort !== 'manual';

function matchesSearch(task: TaskItem, search: string): boolean {
  const term = search.trim().toLowerCase();
  if (!term) return true;
  return [task.title, String(task.id), task.priority, task.assignee ?? ''].some(value =>
    value.toLowerCase().includes(term),
  );
}

function matchesStatus(task: TaskItem, status: BacklogTaskFilters['status'], isDone: IsDone): boolean {
  if (status === 'all') return true;
  if (status === 'done') return isDone(task);
  return !isDone(task) && (status === 'open' || (task.openBlockerCount ?? 0) > 0);
}

function matchesAssignee(task: TaskItem, assignee: BacklogTaskFilters['assignee']): boolean {
  if (assignee === 'all') return true;
  return Boolean(task.assignee?.trim()) === (assignee === 'assigned');
}

const PRIORITY_RANK: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };
const UNKNOWN_PRIORITY_RANK = 9;
const priorityRank = (task: TaskItem) => PRIORITY_RANK[task.priority] ?? UNKNOWN_PRIORITY_RANK;
const dueTime = (task: TaskItem) => parsePickerDate(task.dueDate ?? undefined)?.getTime() ?? Number.MAX_SAFE_INTEGER;

const COMPARATORS: Record<Exclude<BacklogSort, 'manual'>, (a: TaskItem, b: TaskItem) => number> = {
  dueDate: (a, b) => dueTime(a) - dueTime(b),
  priority: (a, b) => priorityRank(a) - priorityRank(b),
  storyPoints: (a, b) => (b.storyPoints ?? -1) - (a.storyPoints ?? -1),
};

/** The tasks of one section as the filter bar asks for them. Manual order is the order they arrive in. */
export function filterTasks(tasks: TaskItem[], filters: BacklogTaskFilters, isDone: IsDone): TaskItem[] {
  const matching = tasks.filter(
    task =>
      matchesSearch(task, filters.search) &&
      (filters.priority === 'all' || task.priority === filters.priority) &&
      matchesStatus(task, filters.status, isDone) &&
      matchesAssignee(task, filters.assignee) &&
      matchesReadinessFilter(task, filters.readiness),
  );
  return filters.sort === 'manual' ? matching : matching.sort(COMPARATORS[filters.sort]);
}
