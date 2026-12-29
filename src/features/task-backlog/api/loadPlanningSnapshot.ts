import { fetchTaskSummaryPage, type TaskItem } from '@/features/task-management';
import { mergeBacklogPages } from '../utils/backlogNavigationState';
import type { SprintSection } from '../types';

const PLANNING_PAGE_SIZE = 100;

/** Loaded tasks, server totals and loaded page counts, each keyed by section id. */
export type PlanningSnapshot = {
  tasks: Record<string, TaskItem[]>;
  totals: Record<string, number>;
  pages: Record<string, number>;
};

type SnapshotRequest = {
  productId: number;
  sections: SprintSection[];
  /** How many pages of each section the board currently shows; sections without an entry read one. */
  desiredPages: Record<string, number>;
  sortTasks: (tasks: TaskItem[]) => TaskItem[];
  isCurrent: () => boolean;
};

/** Reads one page of a planning section. */
export const fetchPlanningPage = (productId: number, section: SprintSection, page: number) =>
  fetchTaskSummaryPage(productId, { sprintId: section.sprintId ?? 0, page, pageSize: PLANNING_PAGE_SIZE });

/** Reads every planning section together, so the board never mixes old and new memberships; null when outdated. */
export async function loadPlanningSnapshot({
  productId,
  sections,
  desiredPages,
  sortTasks,
  isCurrent,
}: SnapshotRequest): Promise<PlanningSnapshot | null> {
  const snapshot: PlanningSnapshot = { tasks: {}, totals: {}, pages: {} };
  await Promise.all(
    sections.map(async section => {
      const first = await fetchPlanningPage(productId, section, 1);
      const pageCount = isCurrent() ? Math.min(desiredPages[section.id] ?? 1, first.totalPages) : 1;
      const more = await Promise.all(
        Array.from({ length: Math.max(0, pageCount - 1) }, (_, index) =>
          fetchPlanningPage(productId, section, index + 2),
        ),
      );
      snapshot.tasks[section.id] = sortTasks(mergeBacklogPages([first.items, ...more.map(page => page.items)]));
      snapshot.totals[section.id] = first.totalCount;
      snapshot.pages[section.id] = pageCount;
    }),
  );
  return isCurrent() ? snapshot : null;
}
