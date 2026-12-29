import { localizeDefaultColumnLabel } from '@/features/task-management/utils/board/columnLabels';
import { taskKey } from '@/features/task-management/utils/taskKey';
import { getT, type Locale } from '@/i18n';
import type { DeliveryItem } from '../api/deliveryControlApi';

type WorkIdentity = Pick<DeliveryItem, 'id' | 'workType'>;

export function normalize(value?: string | null): string {
  return String(value || '')
    .trim()
    .toLowerCase();
}

/** Task and ticket ids overlap, so an item is only identified by both its type and its id. */
export const isSameItem = (left: WorkIdentity, right: WorkIdentity | null | undefined) =>
  left.id === right?.id && left.workType === right.workType;

/** Same identifier as the board and support pages: product key for tasks (AM-12), SUP-n for tickets. */
export const workItemKey = (item: WorkIdentity) => (item.workType === 'Task' ? taskKey(item.id) : `SUP-${item.id}`);

export const workTypeLabelKey = (item: WorkIdentity) =>
  item.workType === 'Task' ? 'deliveryWorkspace.task' : 'deliveryWorkspace.ticket';

/** The API sends a placeholder instead of an empty name for work without an owner. */
const NO_ASSIGNEE = ['', 'unassigned', '-', '0'];
export const isUnassigned = (item: DeliveryItem) => NO_ASSIGNEE.includes(normalize(item.assignee));

export const assigneeAvatarUrl = (item: DeliveryItem) =>
  item.assigneeAvatarUrl ?? item.assigneeProfileImageUrl ?? item.avatarUrl ?? item.profileImageUrl ?? null;

const statusKey = (status: string | undefined) => normalize(status).replace(/_/g, '-');

export function statusLabel(status: string | undefined, locale: Locale): string {
  const key = `deliveryWorkspace.statuses.${statusKey(status)}`;
  const label = getT(locale)(key);
  if (label !== key) return label;
  return status ? localizeDefaultColumnLabel(status, locale) : '—';
}

export type StatusTone = 'success' | 'info' | 'warning' | 'neutral';

const STATUS_TONES: Record<string, StatusTone> = {
  done: 'success',
  production: 'success',
  resolved: 'success',
  completed: 'success',
  'in-progress': 'info',
  inprogress: 'info',
  review: 'info',
  'ready-to-deploy': 'info',
  reopened: 'warning',
  blocked: 'warning',
  'on-hold': 'warning',
};

/** Colour family for a task or ticket status, used by the shared status pill. */
export const statusTone = (status: string | undefined): StatusTone => STATUS_TONES[statusKey(status)] ?? 'neutral';

export function priorityLabel(priority: string | undefined, locale: Locale): string {
  const key = `deliveryWorkspace.priorities.${normalize(priority)}`;
  const label = getT(locale)(key);
  return label !== key ? label : priority || '—';
}

/** The page's URL with the task or ticket drawer open for the item. */
export function workItemDrawerSearch(search: string, productId: number, item: WorkIdentity, comment: boolean): string {
  const params = new URLSearchParams(search);
  params.set('productId', String(productId));
  if (comment) params.set('deliveryAction', 'comment');
  else params.delete('deliveryAction');
  const [shown, other] = item.workType === 'Task' ? ['task', 'ticket'] : ['ticket', 'task'];
  params.delete(`${other}Id`);
  params.delete(`${other}Drawer`);
  params.set(`${shown}Id`, String(item.id));
  params.set(`${shown}Drawer`, '1');
  return `?${params.toString()}`;
}
