import type { TaskItem } from '@/features/task-management';
import type { SprintSection } from '../types';
import { isBacklogSection } from './backlogSections';
import { getTaskSprintIds } from './sprintMembership';

/** A planning move changes only the visible source membership. Other sprint memberships remain intact. */
export function planSprintMove(
  currentSprintIds: number[],
  sourceSprintId: number | null,
  targetSprintId: number | null,
): number[] {
  if (targetSprintId == null) return [];
  return Array.from(new Set([...currentSprintIds.filter(id => id !== sourceSprintId), targetSprintId]));
}

/** The sprint ids of a task after moving it from one section to another; the backlog means no sprint at all. */
export const planSectionMove = (task: TaskItem, source: SprintSection, target: SprintSection): number[] =>
  planSprintMove(getTaskSprintIds(task), source.sprintId || null, isBacklogSection(target) ? null : target.sprintId);
