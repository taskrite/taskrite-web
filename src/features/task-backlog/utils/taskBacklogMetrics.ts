import type { SprintItem, TaskItem } from '@/features/task-management';
import { isBacklogSprint } from './backlogSections';
import { parseSprintDate } from './sprintCalendarModel';

type SectionLike = {
  sprint?: Pick<SprintItem, 'capacityPoints'>;
} | null;

export type SectionMetrics = {
  progress: number;
  usedPoints: number;
  capacityPoints: number | null;
  capacityRatio: number | null;
  unassignedCount: number;
  overdueCount: number;
  storyPoints: number;
  openCount: number;
};

export type SprintPortfolioStats = {
  total: number;
  active: number;
  planned: number;
  completed: number;
};

export function buildSectionMetrics(
  section: SectionLike,
  tasks: TaskItem[],
  isTaskCompleted: (task: TaskItem) => boolean,
  today: Date,
): SectionMetrics {
  if (!section) {
    return {
      progress: 0,
      usedPoints: 0,
      capacityPoints: null,
      capacityRatio: null,
      unassignedCount: 0,
      overdueCount: 0,
      storyPoints: 0,
      openCount: 0,
    };
  }

  let completedCount = 0;
  let usedPoints = 0;
  let unassignedCount = 0;
  let overdueCount = 0;
  for (const task of tasks) {
    const completed = isTaskCompleted(task);
    if (completed) completedCount++;
    usedPoints += task.storyPoints ?? 0;
    if (!task.assignee?.trim()) unassignedCount++;
    if (!completed) {
      const due = parseSprintDate(task.dueDate);
      if (due && due < today) overdueCount++;
    }
  }
  const capacityPoints = section.sprint?.capacityPoints ?? null;

  return {
    progress: tasks.length === 0 ? 0 : Math.round((completedCount / tasks.length) * 100),
    usedPoints,
    capacityPoints,
    capacityRatio:
      capacityPoints && capacityPoints > 0 ? Math.min(100, Math.round((usedPoints / capacityPoints) * 100)) : null,
    unassignedCount,
    overdueCount,
    storyPoints: usedPoints,
    openCount: tasks.length - completedCount,
  };
}

export function buildSprintPortfolioStats(sprints: SprintItem[]): SprintPortfolioStats {
  const businessSprints = sprints.filter(sprint => !isBacklogSprint(sprint));

  return {
    total: businessSprints.length,
    active: businessSprints.filter(sprint => sprint.status === 'active').length,
    planned: businessSprints.filter(sprint => sprint.status === 'planned').length,
    completed: businessSprints.filter(sprint => sprint.status === 'completed').length,
  };
}
