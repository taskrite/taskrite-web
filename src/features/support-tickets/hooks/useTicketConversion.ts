import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { translate } from '@/i18n';
import { getApiErrorMessage } from '@/lib/api/apiErrors';
import { convertSupportTicketToTask } from '../api/supportTicketApi';
import type { ConvertedTask } from '../components/dialogs/ConvertTicketToTaskModal';
import type { SupportTicket } from '../types';
import { conversionFormFor, conversionPayload, EMPTY_CONVERSION_FORM } from '../utils/taskConversion';

type Options = {
  productId: number | null;
  ticket: SupportTicket | null;
  canAccessTaskBoard: boolean;
  /** Reloads the ticket and its history after the conversion. */
  refreshTicket: (ticketId: number) => Promise<void>;
};

/** Turns the open ticket into a board task: dialog state, form and request. */
export function useTicketConversion({ productId, ticket, canAccessTaskBoard, refreshTicket }: Options) {
  const { locale } = useI18n();
  const { addNotification } = useNotification();
  const [isOpen, setIsOpen] = React.useState(false);
  const [converting, setConverting] = React.useState(false);
  const [form, setForm] = React.useState(EMPTY_CONVERSION_FORM);
  const [createdTask, setCreatedTask] = React.useState<ConvertedTask | null>(null);

  React.useEffect(() => {
    if (!canAccessTaskBoard) setIsOpen(false);
  }, [canAccessTaskBoard]);

  const open = () => {
    if (!canAccessTaskBoard || !ticket) return;
    setForm(conversionFormFor(ticket, locale));
    setCreatedTask(null);
    setIsOpen(true);
  };

  const close = () => {
    setIsOpen(false);
    setCreatedTask(null);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canAccessTaskBoard || !ticket || !productId) return;
    if (!form.title.trim()) {
      addNotification(translate(locale, 'ui.supportTickets.taskTitleRequired'), 'error');
      return;
    }

    setConverting(true);
    try {
      const created = await convertSupportTicketToTask(productId, ticket.id, conversionPayload(form, ticket));
      await refreshTicket(ticket.id);
      addNotification(translate(locale, 'ui.supportTickets.ticketConvertedTask'), 'success');
      // Keep the dialog open on a confirmation with a link to the new task; without an id, close as before.
      if (created) setCreatedTask({ ...created, productId });
      else setIsOpen(false);
    } catch (error) {
      console.error('Error converting ticket to task:', error);
      addNotification(getApiErrorMessage(error, { locale, operation: 'support.manage' }), 'error');
    } finally {
      setConverting(false);
    }
  };

  return { isOpen, converting, form, setForm, createdTask, open, close, submit };
}
