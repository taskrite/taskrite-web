import { translate } from '@/i18n';
import { unassignedLabel } from '@/features/task-management/utils/taskAssignee';
import { workflowStatusLabel } from '@/features/task-management/utils/taskDisplay';

const DAY_MS = 24 * 60 * 60 * 1000;

const TICKET_STATUS_KEYS: Record<string, string> = {
  open: 'open',
  'in-progress': 'inProgress',
  resolved: 'resolved',
  closed: 'closed',
  reopened: 'reopened',
  completed: 'completed',
};

export function ticketStatusTone(status?: string): 'success' | 'info' | 'warning' | 'neutral' {
  switch (status) {
    case 'resolved':
    case 'completed':
      return 'success';
    case 'in-progress':
      return 'info';
    case 'reopened':
      return 'warning';
    default:
      return 'neutral';
  }
}

/** The readable status; a status this app does not know is shown as the server sent it. */
export function ticketStatusLabel(status: string | undefined, locale: string): string {
  if (!status) return translate(locale, 'ui.messageEmbeds.open');
  const key = TICKET_STATUS_KEYS[status];
  return key ? translate(locale, `supportTickets.statusLabels.${key}`) : status;
}

/** The readable priority; an unknown one falls back to its raw value. */
export function priorityLabel(locale: string, priority: string, scope: 'task' | 'ticket'): string {
  const key = scope === 'task' ? `taskManagement.${priority}` : `supportTickets.priorityLabels.${priority}`;
  const label = translate(locale, key);
  return label === key ? priority : label;
}

/** The API sends "Unassigned" when nobody is assigned; people see it in their own language. */
export function assigneeLabel(name: string, locale: string): string {
  return name === 'Unassigned' ? unassignedLabel(locale) : name;
}

type WorkflowState = { statusColumn?: string; statusText?: string };

/** The board column of a task, or its status when the column is not known. */
export function rawWorkflowState(task: WorkflowState): string {
  return task.statusColumn || task.statusText || '';
}

/** Column names ("Code review") are shown as they are; raw slugs ("todo", "in-progress") get the readable label. */
export function workflowDisplayLabel(task: WorkflowState, locale: string): string {
  const raw = rawWorkflowState(task);
  return /^[a-z_-]+$/.test(raw) ? workflowStatusLabel(raw, locale) : raw;
}

export function formatTaskDueDate(dueDate: string, locale: string, now: Date = new Date()): string {
  const days = Math.floor((new Date(dueDate).getTime() - now.getTime()) / DAY_MS);
  if (days < 0) return translate(locale, 'auto.groupChat_taskOverdue', { count: Math.abs(days) });
  if (days === 0) return translate(locale, 'ui.messageEmbeds.today');
  if (days === 1) return translate(locale, 'ui.messageEmbeds.tomorrow');
  return translate(locale, 'auto.groupChat_taskDaysLeft', { count: days });
}

/** Colour of a workflow state, guessed from its name because every board names its own columns. */
export function workflowTone(raw: string): 'success' | 'warning' | 'info' | 'neutral' {
  if (/done|complete|closed|bitti|tamam/i.test(raw)) return 'success';
  if (/review|test|incele/i.test(raw)) return 'warning';
  if (/progress|doing|yap[ıi]l/i.test(raw)) return 'info';
  return 'neutral';
}
