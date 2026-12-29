import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { translate } from '@/i18n';
import { getApiErrorMessage } from '@/lib/api/apiErrors';
import { updateSupportTicket } from '../api/supportTicketApi';
import type { DepartmentUser, SupportTicket, SupportTicketStatus } from '../types';

type TicketChange = Partial<Parameters<typeof updateSupportTicket>[2]>;

type Options = {
  productId: number | null;
  ticket: SupportTicket | null;
  setTicket: React.Dispatch<React.SetStateAction<SupportTicket | null>>;
  canAssign: boolean;
  assignees: DepartmentUser[];
  /** Reloads the ticket and its history after a stored change. */
  refreshTicket: (ticketId: number) => Promise<void>;
};

/** Status, priority and assignee changes of the open ticket. */
export function useTicketUpdates({ productId, ticket, setTicket, canAssign, assignees, refreshTicket }: Options) {
  const { t, locale } = useI18n();
  const { addNotification } = useNotification();

  const save = async (change: TicketChange, successMessage: string, errorLog: string, onSaved?: () => void) => {
    if (!ticket || !productId) return;
    try {
      // The update contract treats a missing assignee as "unassign", so the current one is always sent.
      await updateSupportTicket(productId, ticket.id, {
        status: ticket.status,
        assignedTo: ticket.assignedTo?.id,
        ...change,
      });
      onSaved?.();
      addNotification(successMessage, 'success');
      await refreshTicket(ticket.id);
    } catch (error) {
      console.error(errorLog, error);
      addNotification(getApiErrorMessage(error, { locale, operation: 'support.manage' }), 'error');
    }
  };

  const changeStatus = (status: SupportTicketStatus) =>
    save({ status }, t('supportTickets.success.statusUpdated'), 'Error updating ticket:');

  const changePriority = async (priority: SupportTicket['priority']) => {
    if (priority === ticket?.priority) return;
    await save({ priority }, translate(locale, 'supportDetail.priorityUpdated'), 'Error updating ticket priority:');
  };

  const changeAssignee = async (assigneeId: number | null) => {
    if (!ticket || !productId) return;
    if (!canAssign) {
      addNotification(
        locale === 'tr'
          ? 'Atanan kişiyi değiştirme yetkiniz yok.'
          : 'You do not have permission to change the assignee.',
        'warning',
      );
      return;
    }

    const assignee = assigneeId ? assignees.find(person => person.userId === assigneeId) : undefined;
    if (assigneeId && !assignee) {
      addNotification(translate(locale, 'ui.supportTickets.onlyTargetDepartmentMembers'), 'error');
      return;
    }

    const showNewAssignee = () =>
      setTicket({
        ...ticket,
        assignedTo: assignee ? { id: assignee.userId, name: assignee.name } : undefined,
        updatedAt: new Date().toISOString(),
      });
    await save(
      { assignedTo: assigneeId },
      translate(locale, 'ui.supportTickets.assigneeUpdated'),
      'Error updating assignee:',
      showNewAssignee,
    );
  };

  return { changeStatus, changePriority, changeAssignee };
}
