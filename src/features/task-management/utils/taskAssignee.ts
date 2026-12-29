import { translateFor } from '@/i18n';
import type { AssigneeOption, Task } from '../types';

export const UNASSIGNED_FILTER_VALUE = 'taskrite:assignee:unassigned';
type Assignment = Pick<
  Partial<Task>,
  'assignee' | 'assigneeId' | 'assigneeUserId' | 'assigneePrincipalId' | 'assigneeType'
>;
const hasId = (id: unknown): id is number => typeof id === 'number' && Number.isFinite(id) && id > 0;
const usableName = (name?: string | null) =>
  !!name?.trim() &&
  !['unknown', '-', 'unassigned', 'atanmamış', 'atanmamiş'].includes(
    name
      .trim()
      .toLowerCase()
      .replace(/\u0307/g, ''),
  );

export const unassignedLabel = (locale: string) => translateFor(locale.startsWith('tr'), 'ui.taskAssignee.unassigned');

export function buildTaskAssigneeChange(option: AssigneeOption | null) {
  return {
    payload: {
      assignee: option?.name ?? '',
      assigneeId: option?.userId ?? null,
      assigneePrincipalId: option?.principalId ?? null,
    },
    patch: {
      assignee: option?.name ?? '',
      assigneeId: option?.userId ?? undefined,
      assigneePrincipalId: option?.principalId ?? null,
      assigneeType: option?.type ?? null,
      assigneeUserId: option?.userId ?? null,
      assigneeAvatarUrl: option?.avatarUrl ?? option?.profileImageUrl ?? null,
      assigneeProfileImageUrl: option?.profileImageUrl ?? option?.avatarUrl ?? null,
    } satisfies Partial<Task>,
  };
}

export function isTaskUnassigned(task: Assignment) {
  return ![task.assigneePrincipalId, task.assigneeUserId, task.assigneeId].some(hasId) && !usableName(task.assignee);
}

export function taskAssigneeLabel(task: Assignment, locale: string) {
  if (isTaskUnassigned(task)) return unassignedLabel(locale);
  return usableName(task.assignee)
    ? task.assignee!.trim()
    : translateFor(locale.startsWith('tr'), 'ui.taskAssignee.assignedPerson');
}

/** Stable grouping identity: principal or user id first; the display name only for legacy rows without ids. */
export function taskAssigneeGroupKey(task: Assignment) {
  if (isTaskUnassigned(task)) return 'none';
  if (hasId(task.assigneePrincipalId)) return `principal:${task.assigneePrincipalId}`;
  const userId = hasId(task.assigneeUserId) ? task.assigneeUserId : task.assigneeId;
  if (hasId(userId)) return `user:${userId}`;
  return `name:${(task.assignee ?? '').trim().normalize('NFC').toLocaleLowerCase('tr')}`;
}

export function isTaskAssignedToUser(
  task: Assignment,
  user: { userId?: number; principalId?: number; names?: string[] },
) {
  if ((task.assigneeType && task.assigneeType.toUpperCase() !== 'USER') || isTaskUnassigned(task)) return false;
  if (hasId(task.assigneePrincipalId) && hasId(user.principalId)) return task.assigneePrincipalId === user.principalId;
  const assignedUserId = hasId(task.assigneeUserId) ? task.assigneeUserId : task.assigneeId;
  if (hasId(assignedUserId) && hasId(user.userId)) return assignedUserId === user.userId;
  // Only legacy rows without identity fields may fall back to display names.
  if (hasId(task.assigneePrincipalId) || hasId(assignedUserId)) return false;
  const name = task.assignee?.trim().normalize('NFC').toLocaleLowerCase('tr');
  return !!name && (user.names ?? []).some(value => value.trim().normalize('NFC').toLocaleLowerCase('tr') === name);
}
