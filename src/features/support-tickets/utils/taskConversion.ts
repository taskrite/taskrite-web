import { translate } from '@/i18n';
import type { ConvertTicketToTaskPayload } from '../api/supportTicketApi';
import type { ConvertTaskFormState } from '../components/dialogs/ConvertTicketToTaskModal';
import type { SupportTicket } from '../types';

export const EMPTY_CONVERSION_FORM: ConvertTaskFormState = {
  title: '',
  description: '',
  priority: 'medium',
  dueDate: '',
  storyPoints: '',
  assigneeUserId: '',
  productColumnId: '',
  sprintId: '',
};

export function conversionFormFor(ticket: SupportTicket, locale: string): ConvertTaskFormState {
  const key = `SUP-${ticket.id}`;
  const description = [
    ticket.description || '',
    '',
    '---',
    translate(locale, 'ui.ticketToTask.sourceTicket', { key }),
    translate(locale, 'ui.ticketToTask.departmentFlow', {
      from: ticket.fromDepartment || '—',
      to: ticket.toDepartment || '—',
    }),
  ];
  return {
    ...EMPTY_CONVERSION_FORM,
    title: `${key} - ${ticket.title}`,
    description: description.join('\n').trim(),
    priority: ticket.priority || 'medium',
  };
}

const positiveId = (value: string) => (Number(value) > 0 ? Number(value) : undefined);

export function conversionPayload(form: ConvertTaskFormState, ticket: SupportTicket): ConvertTicketToTaskPayload {
  const storyPoints = form.storyPoints.trim() ? Number(form.storyPoints) : null;
  const chosenAssignee = positiveId(form.assigneeUserId);
  return {
    title: form.title.trim(),
    description: form.description.trim(),
    priority: form.priority,
    dueDate: form.dueDate || null,
    storyPoints: Number.isFinite(storyPoints) ? storyPoints : null,
    // The server resolves the display name of a chosen person; the ticket assignee stays the default.
    assignee: chosenAssignee ? undefined : ticket.assignedTo?.name,
    assigneeId: chosenAssignee ?? ticket.assignedTo?.id,
    productColumnId: positiveId(form.productColumnId),
    sprintId: positiveId(form.sprintId),
    tags: ['support-ticket', `ticket-${ticket.id}`],
  };
}
