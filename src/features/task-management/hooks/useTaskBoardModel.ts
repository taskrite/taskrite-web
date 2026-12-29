import { useMemo } from 'react';
import { matchesDashboardTaskFocus, type DashboardTaskFocus } from '@/features/dashboard/utils/taskFocus';
import type { SprintItem } from '../api/taskData';
import type { ProductColumn, ProjectUserOption, Task } from '../types';
import { orderColumnBuckets } from '../utils/board/boardOrdering';
import {
  buildFilterAssigneeOptions,
  buildTaskBoardStats,
  filterTaskBoardTasks,
  groupTasksByColumn,
  selectSprintScopedTasks,
} from '../utils/board/boardSelectors';
import type { BoardFilter } from '../utils/board/boardViews';

type CurrentUser = { userId?: number; name?: string | null; username?: string | null } | null | undefined;

type TaskBoardModelOptions = {
  tasks: Task[];
  sprints: SprintItem[];
  columns: ProductColumn[];
  projectUsers: ProjectUserOption[];
  filter: BoardFilter;
  /** Set when the board was opened from a dashboard number: my tasks of every sprint that match it. */
  dashboardFocus: DashboardTaskFocus | null;
  user: CurrentUser;
  locale: string;
};

const countActiveFilters = (filter: BoardFilter) =>
  [
    filter.search,
    filter.priority,
    filter.status,
    filter.columnId,
    filter.due,
    filter.epic,
    filter.myTasks,
    filter.blocked,
    filter.assignees.length > 0,
  ].filter(Boolean).length;

/** What the board, the list and the timeline show: the active sprint's tasks, filtered and grouped by column. */
export function useTaskBoardModel({
  tasks,
  sprints,
  columns,
  projectUsers,
  filter,
  dashboardFocus,
  user,
  locale,
}: TaskBoardModelOptions) {
  const sortedSprints = useMemo(() => [...sprints].sort((first, second) => second.id - first.id), [sprints]);
  const currentSprint = useMemo(
    () => sortedSprints.find(sprint => sprint.status === 'active') ?? null,
    [sortedSprints],
  );
  const sprintScopedTasks = useMemo(
    () =>
      dashboardFocus
        ? tasks.filter(task => matchesDashboardTaskFocus(task, dashboardFocus, columns))
        : selectSprintScopedTasks(tasks, currentSprint),
    [currentSprint, tasks, dashboardFocus, columns],
  );
  const filterWithUser = useMemo(() => {
    const member = projectUsers.find(candidate => candidate.userId === user?.userId);
    return {
      ...filter,
      myTasks: Boolean(dashboardFocus) || filter.myTasks,
      currentUserId: user?.userId,
      currentUserPrincipalId: member?.principalId,
      currentUserNames: [user?.name, user?.username, member?.name].filter((name): name is string => Boolean(name)),
      currentUserName: user?.name || user?.username || '',
    };
  }, [filter, projectUsers, user?.userId, user?.name, user?.username, dashboardFocus]);
  const filteredTasks = useMemo(
    () => filterTaskBoardTasks(sprintScopedTasks, filterWithUser, columns),
    [columns, filterWithUser, sprintScopedTasks],
  );
  // The manual board order is applied per column; unranked cards keep the server's order.
  const totalTasksByColumn = useMemo(
    () => orderColumnBuckets(groupTasksByColumn(sprintScopedTasks, columns)),
    [columns, sprintScopedTasks],
  );
  const tasksByColumn = useMemo(
    () => orderColumnBuckets(groupTasksByColumn(filteredTasks, columns)),
    [columns, filteredTasks],
  );
  const stats = useMemo(
    () => buildTaskBoardStats(sprintScopedTasks, columns, totalTasksByColumn),
    [columns, sprintScopedTasks, totalTasksByColumn],
  );
  const filterAssigneeOptions = useMemo(
    () => buildFilterAssigneeOptions(sprintScopedTasks, projectUsers, locale),
    [projectUsers, sprintScopedTasks, locale],
  );
  const activeFilterCount = countActiveFilters(filter);

  return {
    sortedSprints,
    currentSprint,
    filteredTasks,
    tasksByColumn,
    totalTasksByColumn,
    stats,
    filterAssigneeOptions,
    activeFilterCount,
    hasActiveFilters: activeFilterCount > 0,
  };
}
