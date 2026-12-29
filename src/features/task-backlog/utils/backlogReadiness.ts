import { parseCriteria } from '@/features/task-management/utils/planning/acceptanceChecklist';
import type { TaskItem } from '@/features/task-management/api/taskData';

/**
 * Definition of Ready, from what a backlog row already carries (no extra request):
 * the work is sized, says how it will be accepted, and nothing open blocks it.
 */
export type ReadinessGap = 'estimate' | 'criteria' | 'blocked';
export type BacklogReadinessFilter = 'all' | 'unestimated' | 'ready' | 'notReady';
export const BACKLOG_READINESS_FILTERS: readonly BacklogReadinessFilter[] = ['all', 'unestimated', 'ready', 'notReady'];

type ReadinessFields = Pick<
  TaskItem,
  'storyPoints' | 'originalEstimateMinutes' | 'acceptanceCriteria' | 'openBlockerCount'
>;

/** Story points (0 counts: it is a deliberate size) or a time estimate. */
export function isTaskEstimated(task: ReadinessFields): boolean {
  return task.storyPoints != null || (task.originalEstimateMinutes ?? 0) > 0;
}

function hasAcceptanceCriteria(text: string | null | undefined): boolean {
  const parsed = parseCriteria(text);
  return parsed.total > 0 || parsed.lines.length > 0;
}

export function readinessGaps(task: ReadinessFields): ReadinessGap[] {
  const gaps: ReadinessGap[] = [];
  if (!isTaskEstimated(task)) gaps.push('estimate');
  if (!hasAcceptanceCriteria(task.acceptanceCriteria)) gaps.push('criteria');
  if ((task.openBlockerCount ?? 0) > 0) gaps.push('blocked');
  return gaps;
}

export function isTaskReady(task: ReadinessFields): boolean {
  return readinessGaps(task).length === 0;
}

export function matchesReadinessFilter(task: ReadinessFields, filter: BacklogReadinessFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'unestimated') return !isTaskEstimated(task);
  return filter === 'ready' ? isTaskReady(task) : !isTaskReady(task);
}
