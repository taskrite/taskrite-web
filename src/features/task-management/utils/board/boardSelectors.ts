import { extractDateOnly, formatPickerDate, isColumnDoneLike } from '../taskDisplay';
import { parseTaskKey } from '../taskKey';
import type { Filter, ProductColumn, ProjectUserOption, Task } from '../../types';
import { isTaskAssignedToUser, isTaskUnassigned, UNASSIGNED_FILTER_VALUE, unassignedLabel } from '../taskAssignee';

export type TaskBoardFilter = Filter & {
  assignees: string[];
  currentUserName?: string;
  currentUserNames?: string[];
  currentUserId?: number;
  currentUserPrincipalId?: number;
};

export type TaskBoardAssigneeFilterOption = {
  value: string;
  label: string;
  userId?: number;
  avatarUrl?: string | null;
  profileImageUrl?: string | null;
};

// Preserve Array.find's first-match behavior, including duplicate column IDs.
function indexColumns(columns: ProductColumn[]): Map<number, ProductColumn> {
  const indexed = new Map<number, ProductColumn>();
  for (const column of columns) {
    if (!Number.isNaN(column.id) && !indexed.has(column.id)) indexed.set(column.id, column);
  }
  return indexed;
}

export function taskBelongsToSprint(task: Task, sprintId: number): boolean {
  if (task.sprintId === sprintId) return true;
  if (Array.isArray(task.sprintIds) && task.sprintIds.includes(sprintId)) return true;
  return Array.isArray(task.sprints) && task.sprints.some(sprint => sprint.id === sprintId);
}

export function selectSprintScopedTasks(tasks: Task[], currentSprint: { id: number } | null | undefined): Task[] {
  if (!currentSprint) return [];
  return tasks.filter(task => taskBelongsToSprint(task, currentSprint.id));
}

export function filterTaskBoardTasks(tasks: Task[], filter: TaskBoardFilter, columns: ProductColumn[] = []): Task[] {
  const searchTerm = filter.search.trim().toLowerCase();
  const today = new Date();
  const todayIso = formatPickerDate(today);
  const weekAhead = new Date(today);
  weekAhead.setDate(today.getDate() + 7);
  const weekAheadIso = formatPickerDate(weekAhead);
  const selectedColumnId = typeof filter.columnId === 'number' ? filter.columnId : null;
  const columnsById = filter.status || filter.due === 'overdue' ? indexColumns(columns) : undefined;

  return tasks.filter(task => {
    if (filter.priority && task.priority !== filter.priority) return false;
    if (
      filter.assignees.length > 0 &&
      !filter.assignees.some(value =>
        value === UNASSIGNED_FILTER_VALUE
          ? isTaskUnassigned(task)
          : !isTaskUnassigned(task) && value === task.assignee?.trim(),
      )
    )
      return false;
    if (filter.status && columnsById?.get(task.productColumnId!)?.status !== filter.status) return false;
    if (selectedColumnId != null && task.productColumnId !== selectedColumnId) return false;
    if (filter.blocked && !(task.openBlockerCount && task.openBlockerCount > 0)) return false;
    if (filter.epic === 'none' && task.parentTaskId != null) return false;
    if (typeof filter.epic === 'number' && task.parentTaskId !== filter.epic) return false;
    if (
      filter.myTasks &&
      !isTaskAssignedToUser(task, {
        userId: filter.currentUserId,
        principalId: filter.currentUserPrincipalId,
        names: filter.currentUserNames ?? (filter.currentUserName ? [filter.currentUserName] : []),
      })
    )
      return false;
    if (filter.due) {
      const dueDate = extractDateOnly(task.dueDate);
      if (filter.due === 'none' && dueDate) return false;
      // Same rule as the card badge: finished work is never overdue.
      if (
        filter.due === 'overdue' &&
        (!dueDate || dueDate >= todayIso || isColumnDoneLike(columnsById?.get(task.productColumnId!) ?? null))
      )
        return false;
      if (filter.due === 'today' && dueDate !== todayIso) return false;
      if (filter.due === 'week' && (!dueDate || dueDate < todayIso || dueDate > weekAheadIso)) return false;
    }
    if (searchTerm && !task.title.toLowerCase().includes(searchTerm) && parseTaskKey(searchTerm) !== task.id)
      return false;
    return true;
  });
}

export function groupTasksByColumn(tasks: Task[], columns: ProductColumn[]): Record<number, Task[]> {
  const groupedTasks: Record<number, Task[]> = {};
  // The last duplicate ID defines its bucket, as in the original reducer.
  const finalColumns = new Map(columns.map(column => [column.id, column]));
  const legacyBuckets = new Map<string, Task[][]>();
  for (const column of finalColumns.values()) {
    const bucket: Task[] = [];
    groupedTasks[column.id] = bucket;
    const matching = legacyBuckets.get(column.columnName) ?? [];
    matching.push(bucket);
    legacyBuckets.set(column.columnName, matching);
  }
  for (const task of tasks) {
    if (task.productColumnId === undefined) {
      for (const bucket of legacyBuckets.get(task.status) ?? []) bucket.push(task);
    } else if (!Number.isNaN(task.productColumnId)) {
      groupedTasks[task.productColumnId]?.push(task);
    }
  }
  return groupedTasks;
}

export function buildTaskBoardStats(
  sprintScopedTasks: Task[],
  columns: ProductColumn[],
  tasksByColumn: Record<number, Task[]>,
) {
  const columnsById = indexColumns(columns);
  let completedStatusCount = 0;
  let totalStoryPoints = 0;
  let completedStoryPoints = 0;
  for (const task of sprintScopedTasks) {
    const points = task.storyPoints ?? 0;
    totalStoryPoints += points;
    if (columnsById.get(task.productColumnId!)?.status === 'done') {
      completedStatusCount += 1;
      completedStoryPoints += points;
    }
  }

  return {
    total: sprintScopedTasks.length,
    completed: completedStatusCount,
    open: Math.max(0, sprintScopedTasks.length - completedStatusCount),
    totalStoryPoints,
    completedStoryPoints,
    byColumn: columns.map(column => ({
      id: column.id,
      label: column.columnLabel,
      count: (tasksByColumn[column.id] || []).length,
      storyPoints: (tasksByColumn[column.id] || []).reduce((sum, task) => sum + (task.storyPoints ?? 0), 0),
    })),
  };
}

export function buildFilterAssigneeOptions(
  tasks: Task[],
  projectUsers: ProjectUserOption[],
  locale = 'en',
): TaskBoardAssigneeFilterOption[] {
  const options: TaskBoardAssigneeFilterOption[] = [{ value: UNASSIGNED_FILTER_VALUE, label: unassignedLabel(locale) }];
  const seen = new Set<string>();
  const appendOption = (name: string, details?: Omit<TaskBoardAssigneeFilterOption, 'value' | 'label'>) => {
    const normalizedName = name.trim();
    if (!normalizedName || seen.has(normalizedName)) return;
    seen.add(normalizedName);
    options.push({ value: normalizedName, label: normalizedName, ...details });
  };

  projectUsers.forEach(projectUser => {
    appendOption(projectUser.name ?? '', {
      userId: projectUser.userId,
      avatarUrl: projectUser.avatarUrl,
      profileImageUrl: projectUser.profileImageUrl,
    });
  });

  tasks.forEach(task => {
    if (!isTaskUnassigned(task)) appendOption(task.assignee ?? '');
  });

  return options;
}
