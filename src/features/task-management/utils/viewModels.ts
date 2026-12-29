import { getDateLocale, localeFor, translateFor } from '@/i18n';
import { parseBusinessTimestamp } from '@/lib/format/businessTime';
import {
  buildTeamWorkloadInsights,
  extractDateOnly,
  formatPickerDate,
  getSubtaskCompletionStats,
  isColumnDoneLike,
  isTaskOverdue,
} from './taskDisplay';
import type { CdnFile, ProductColumn, ProjectUserOption, SubTask, Task, TaskHistoryEntry, TimeEntry } from '../types';
import type { SprintItem } from '../api/taskData';
import { daysUntil } from './planning/taskPlanning';

export type TaskHistoryFilter = 'all' | 'changes' | 'notes' | 'today';

export type TaskHistoryGroup = {
  key: string;
  representative: TaskHistoryEntry;
  entries: TaskHistoryEntry[];
};

export function buildTaskWorkspaceToolbarModel(
  {
    productName,
    currentSprint,
    hasPlannedSprint = false,
    filteredTaskCount,
    isTurkish,
    plannedPoints,
    completedPoints,
  }: {
    productName?: string | null;
    currentSprint?: {
      name?: string | null;
      goal?: string | null;
      startDate?: string | null;
      endDate?: string | null;
      status?: string | null;
      capacityPoints?: number | null;
    } | null;
    /** A sprint is planned and can be started. */
    hasPlannedSprint?: boolean;
    filteredTaskCount: number;
    isTurkish: boolean;
    /** Story points of every task in the current sprint, for the capacity readout. */
    plannedPoints?: number;
    /** Story points of the sprint's done tasks, for the progress bar. */
    completedPoints?: number;
  },
  today = new Date(),
) {
  // Only an active sprint counts down; a planned one has not started yet.
  const daysLeft =
    currentSprint && (currentSprint.status ?? 'active') === 'active' ? daysUntil(currentSprint.endDate, today) : null;
  return {
    sprintDaysLabel:
      daysLeft == null
        ? null
        : daysLeft > 0
          ? translateFor(isTurkish, 'taskPlanning.sprintDaysLeft', { count: daysLeft })
          : daysLeft === 0
            ? translateFor(isTurkish, 'taskPlanning.sprintLastDay')
            : translateFor(isTurkish, 'taskPlanning.sprintOverdue', { count: -daysLeft }),
    sprintDaysTone:
      daysLeft == null
        ? null
        : daysLeft < 0
          ? ('overdue' as const)
          : daysLeft <= 2
            ? ('soon' as const)
            : ('normal' as const),
    sprintGoal: currentSprint?.goal?.trim() || null,
    // An active sprint without a goal is worth pointing out; a planned one can still get it before it starts.
    sprintNoGoalLabel:
      currentSprint && (currentSprint.status ?? 'active') === 'active' && !currentSprint.goal?.trim()
        ? translateFor(isTurkish, 'ui.taskBoardWorkspace.noGoal')
        : null,
    ...sprintCapacity(currentSprint?.capacityPoints, plannedPoints, isTurkish),
    sprintRangeLabel: formatSprintRange(currentSprint?.startDate, currentSprint?.endDate, isTurkish),
    ...sprintProgress(completedPoints, plannedPoints, isTurkish),
    newTaskLabel: translateFor(isTurkish, 'ui.viewModels.newTask'),
    moreActionsLabel: translateFor(isTurkish, 'ui.viewModels.moreActions'),
    projectLabel: productName || translateFor(isTurkish, 'ui.viewModels.activeProject'),
    sprintLabel: currentSprint?.name ?? translateFor(isTurkish, 'ui.viewModels.noActiveSprint'),
    sprintActionLabel: currentSprint
      ? translateFor(isTurkish, 'ui.viewModels.manageSprint')
      : translateFor(isTurkish, hasPlannedSprint ? 'ui.viewModels.startSprint' : 'ui.noActiveSprintNotice.planSprint'),
    exportLabel: translateFor(isTurkish, 'ui.viewModels.export'),
    exportDisabled: filteredTaskCount === 0,
    tabs: [
      { id: 'board', label: translateFor(isTurkish, 'ui.viewModels.board') },
      { id: 'list', label: translateFor(isTurkish, 'ui.viewModels.list') },
      { id: 'gantt', label: translateFor(isTurkish, 'ui.viewModels.deadlineTimeline') },
    ],
  };
}

const HISTORY_GROUP_WINDOW_MS = 10 * 60 * 1000;

const getHistoryTime = (entry: TaskHistoryEntry) => {
  const time = parseBusinessTimestamp(entry.createdAt).getTime();
  return Number.isNaN(time) ? 0 : time;
};

const getHistoryLogicalType = (entry: TaskHistoryEntry) => {
  const action = `${entry.actionType ?? ''} ${entry.fieldChanged ?? ''}`.toLowerCase();
  if (/subtask/.test(action)) return 'subtask';
  if (/comment/.test(action)) return 'comment';
  if (/note/.test(action)) return 'note';
  if (/assign/.test(action)) return 'assignee';
  if (/priority/.test(action)) return 'priority';
  if (/sprint/.test(action)) return 'sprint';
  if (/due|deadline/.test(action)) return 'due-date';
  if (/story/.test(action)) return 'story-points';
  if (/column|status|workflow/.test(action)) return 'workflow';
  return (entry.actionType || 'update').toLowerCase();
};

type BuildTeamWorkloadViewModelInput = {
  users: ProjectUserOption[];
  tasks: Task[];
  columns: ProductColumn[];
  currentTaskId?: number | null;
  formData: Partial<Task>;
  isUserAssigneeSelected: boolean;
  baseDate?: Date;
  isColumnDone?: (column?: ProductColumn | null) => boolean;
};

export function buildTeamWorkloadViewModel({
  users,
  tasks,
  columns,
  currentTaskId = null,
  formData,
  isUserAssigneeSelected,
  baseDate = new Date(),
  isColumnDone = isColumnDoneLike,
}: BuildTeamWorkloadViewModelInput) {
  const todayIso = formatPickerDate(baseDate);
  const dueSoonIso = formatPickerDate(new Date(baseDate.getTime() + 3 * 24 * 60 * 60 * 1000));
  const teamWorkloadInsights = buildTeamWorkloadInsights({
    users,
    tasks,
    columns,
    currentTaskId,
    todayIso,
    dueSoonIso,
    isColumnDone,
  });
  const recommendedAssignees = teamWorkloadInsights.slice(0, 3);
  const selectedAssigneeWorkload = isUserAssigneeSelected
    ? (teamWorkloadInsights.find(item => item.userId === (formData.assigneeId ?? -1)) ?? null)
    : null;
  const selectedAssigneeRank = selectedAssigneeWorkload
    ? teamWorkloadInsights.findIndex(item => item.userId === selectedAssigneeWorkload.userId) + 1
    : null;
  const leastBusyAssignee = recommendedAssignees[0] ?? null;
  const suggestedAssigneeGap =
    selectedAssigneeWorkload && leastBusyAssignee
      ? selectedAssigneeWorkload.openTasks - leastBusyAssignee.openTasks
      : 0;

  return {
    teamWorkloadInsights,
    recommendedAssignees,
    selectedAssigneeWorkload,
    selectedAssigneeRank,
    leastBusyAssignee,
    suggestedAssigneeGap,
  };
}

type BuildTaskDetailViewModelInput = {
  selectedTask: Task | null;
  columns: ProductColumn[];
  sortedSprints: SprintItem[];
  subtasks: SubTask[];
  taskHistory: TaskHistoryEntry[];
  todayIso: string;
  isColumnDone?: (column?: ProductColumn | null) => boolean;
};

export function buildTaskDetailViewModel({
  selectedTask,
  columns,
  sortedSprints,
  subtasks,
  taskHistory,
  todayIso,
  isColumnDone = isColumnDoneLike,
}: BuildTaskDetailViewModelInput) {
  const detailTaskColumn = selectedTask
    ? (columns.find(column => column.id === selectedTask.productColumnId) ?? null)
    : null;
  const selectedTaskSprintIds = selectedTask?.sprintIds ?? [];
  const selectedTaskSprints = Array.isArray(selectedTask?.sprints) ? selectedTask.sprints : [];
  const availableDetailSprints = selectedTask
    ? sortedSprints.filter(sprint => !selectedTaskSprintIds.includes(sprint.id))
    : [];
  const selectedTaskCommentCount = selectedTask?.comments?.length ?? 0;
  const selectedTaskAttachmentCount = selectedTask?.attachments?.length ?? 0;
  const selectedTaskSubtasks = selectedTask?.subtasks ?? [];
  const selectedTaskLastUpdated = taskHistory[0]?.createdAt ?? selectedTask?.createdAt ?? null;
  const selectedTaskActivityCount =
    selectedTaskCommentCount + selectedTaskAttachmentCount + selectedTaskSubtasks.length;
  const {
    completed: completedSubtasksCount,
    remaining: remainingSubtasksCount,
    percent: subtaskCompletionPercent,
  } = getSubtaskCompletionStats(subtasks);

  return {
    detailTaskColumn,
    selectedTaskSprintIds,
    selectedTaskSprints,
    availableDetailSprints,
    isSelectedTaskOverdue: isTaskOverdue(selectedTask, detailTaskColumn, todayIso, isColumnDone),
    selectedTaskCommentCount,
    selectedTaskAttachmentCount,
    selectedTaskSubtasks,
    selectedTaskLastUpdated,
    selectedTaskActivityCount,
    completedSubtasksCount,
    remainingSubtasksCount,
    subtaskCompletionPercent,
  };
}

export function buildTaskDocumentsSummary(cdnFiles: CdnFile[]) {
  const totalCdnFileSize = cdnFiles.reduce((sum, file) => sum + file.fileSize, 0);
  const totalCdnFileSizeLabel =
    totalCdnFileSize >= 1024 * 1024
      ? `${(totalCdnFileSize / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.round(totalCdnFileSize / 1024)} KB`;

  return {
    totalCdnFileSize,
    totalCdnFileSizeLabel,
    latestCdnFile: cdnFiles[cdnFiles.length - 1] ?? null,
    imageCdnFileCount: cdnFiles.filter(file => file.mimeType.startsWith('image/')).length,
  };
}

export function countOpenSprintRolloverItems(tasks: Task[], columns: ProductColumn[]) {
  return tasks.filter(task => {
    const column = columns.find(item => item.id === task.productColumnId);
    return column?.status !== 'done';
  }).length;
}

export function buildTaskTimeTrackingSummary(timeEntries: TimeEntry[]) {
  const totalTrackedHours = timeEntries.reduce((sum, entry) => sum + entry.hours, 0);
  const latestTimeEntry = timeEntries[0] ?? null;
  const averageSessionHours = timeEntries.length > 0 ? totalTrackedHours / timeEntries.length : 0;
  const timeCategoryCounts = timeEntries.reduce<Record<TimeEntry['category'], number>>(
    (acc, entry) => {
      acc[entry.category] += 1;
      return acc;
    },
    {
      development: 0,
      design: 0,
      testing: 0,
      documentation: 0,
      meeting: 0,
    },
  );
  const topTimeCategory = Object.entries(timeCategoryCounts).sort((first, second) => second[1] - first[1])[0] as
    [TimeEntry['category'], number] | undefined;

  return {
    totalTrackedHours,
    latestTimeEntry,
    averageSessionHours,
    timeCategoryCounts,
    topTimeCategory,
  };
}

type BuildTaskHistoryViewModelInput = {
  taskHistory: TaskHistoryEntry[];
  historyFilter: TaskHistoryFilter;
  historySearch: string;
  localTodayIso: string;
};

export function buildTaskHistoryViewModel({
  taskHistory,
  historyFilter,
  historySearch,
  localTodayIso,
}: BuildTaskHistoryViewModelInput) {
  const historyEntriesTodayCount = taskHistory.filter(
    entry => extractDateOnly(entry.createdAt) === localTodayIso,
  ).length;
  const latestHistoryEntry = taskHistory[0] ?? null;
  const historyFieldCounts = taskHistory.reduce<Record<string, number>>((acc, entry) => {
    if (entry.fieldChanged) {
      acc[entry.fieldChanged] = (acc[entry.fieldChanged] ?? 0) + 1;
    }
    return acc;
  }, {});
  const topHistoryFieldEntry = Object.entries(historyFieldCounts).sort((first, second) => second[1] - first[1])[0];
  const normalizedSearch = historySearch.trim().toLowerCase();
  const filteredTaskHistory = taskHistory
    .filter(entry => {
      if (historyFilter === 'changes') return Boolean(entry.fieldChanged || entry.oldValue || entry.newValue);
      if (historyFilter === 'notes') return Boolean(entry.notes);
      if (historyFilter === 'today') return extractDateOnly(entry.createdAt) === localTodayIso;
      return true;
    })
    .filter(entry => {
      if (!normalizedSearch) return true;

      const haystack = [
        entry.actionType,
        entry.fieldChanged,
        entry.actorName,
        entry.actorDepartment,
        entry.notes,
        entry.oldValue,
        entry.newValue,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return haystack.includes(normalizedSearch);
    });
  const groupedTaskHistory = filteredTaskHistory.reduce<TaskHistoryGroup[]>((groups, entry) => {
    const lastGroup = groups[groups.length - 1];
    const lastEntry = lastGroup?.entries[lastGroup.entries.length - 1];
    const sameTask =
      !lastGroup || !entry.taskId || !lastGroup.representative.taskId
        ? true
        : entry.taskId === lastGroup.representative.taskId;
    const sameActor =
      (entry.actorUserId ?? null) === (lastGroup?.representative.actorUserId ?? null) &&
      (entry.actorName ?? '') === (lastGroup?.representative.actorName ?? '');
    const sameLogicalType = lastGroup
      ? getHistoryLogicalType(entry) === getHistoryLogicalType(lastGroup.representative)
      : false;
    const withinWindow = lastEntry
      ? Math.abs(getHistoryTime(lastEntry) - getHistoryTime(entry)) <= HISTORY_GROUP_WINDOW_MS
      : false;

    if (lastGroup && sameTask && sameActor && sameLogicalType && withinWindow) {
      lastGroup.entries.push(entry);
      return groups;
    }

    groups.push({
      key: `${getHistoryLogicalType(entry)}-${entry.actorUserId ?? entry.actorName ?? 'system'}-${entry.taskId ?? 'task'}-${entry.createdAt}-${groups.length}`,
      representative: entry,
      entries: [entry],
    });
    return groups;
  }, []);

  return {
    historyEntriesTodayCount,
    latestHistoryEntry,
    topHistoryFieldEntry,
    filteredTaskHistory,
    groupedTaskHistory,
  };
}

function formatSprintRange(start: string | null | undefined, end: string | null | undefined, isTurkish: boolean) {
  const startDate = start ? new Date(`${extractDateOnly(start)}T00:00:00`) : null;
  const endDate = end ? new Date(`${extractDateOnly(end)}T00:00:00`) : null;
  if (!startDate || !endDate || Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) return null;
  const format = new Intl.DateTimeFormat(getDateLocale(localeFor(isTurkish)), { day: 'numeric', month: 'short' });
  return `${format.format(startDate)} – ${format.format(endDate)}`;
}

function sprintProgress(completed: number | undefined, total: number | undefined, isTurkish: boolean) {
  if (!total || total <= 0) return { sprintProgressLabel: null, sprintProgressAria: null, sprintProgressPercent: 0 };
  const done = Math.max(0, Math.min(completed ?? 0, total));
  return {
    sprintProgressLabel: translateFor(isTurkish, 'ui.viewModels.sprintProgress', { completed: done, total }),
    sprintProgressAria: translateFor(isTurkish, 'ui.viewModels.sprintProgressLabel', { completed: done, total }),
    sprintProgressPercent: Math.round((done / total) * 100),
  };
}

function sprintCapacity(capacity: number | null | undefined, planned: number | undefined, isTurkish: boolean) {
  if (capacity == null || capacity <= 0 || planned == null)
    return { sprintCapacityLabel: null, sprintOverCapacity: false };
  const over = planned > capacity;
  return {
    sprintCapacityLabel: translateFor(
      isTurkish,
      over ? 'ui.taskBoardWorkspace.overCapacity' : 'ui.taskBoardWorkspace.capacityUse',
      { planned, capacity },
    ),
    sprintOverCapacity: over,
  };
}
