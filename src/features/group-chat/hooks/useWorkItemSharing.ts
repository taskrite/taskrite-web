import API_URLS from '@/config/apiConfig';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { translate } from '@/i18n';
import { authPost } from '@/lib/api/apiClient';
import { logApiFailure } from '@/lib/api/apiErrors';
import type { ChatGroup, SupportTicket, Task } from '../types';
import type { SharePickers } from './useSharePickers';

type WorkItemSharingOptions = {
  selectedGroup: ChatGroup | null;
  canShareTasks: boolean;
  pickers: Pick<SharePickers, 'closeTaskPicker' | 'closeTicketPicker'>;
  refreshMessages: (groupId: number) => Promise<unknown>;
  reloadSharedItems: (groupId: number) => Promise<unknown>;
};

/** Posts a task or a ticket as a card. The server writes the message, so the conversation is read again. */
export function useWorkItemSharing({
  selectedGroup,
  canShareTasks,
  pickers,
  refreshMessages,
  reloadSharedItems,
}: WorkItemSharingOptions) {
  const { addNotification } = useNotification();
  const { locale } = useI18n();

  const postCard = async (url: string, groupId: number, item: { taskId: number } | { ticketId: number }) => {
    const response = await authPost(url, { groupId, ...item });
    if (!response.ok) return false;
    await refreshMessages(groupId);
    await reloadSharedItems(groupId);
    return true;
  };

  /** Resolves true once the task card is posted. */
  const shareTask = async ({ taskId }: Pick<Task, 'taskId'>): Promise<boolean> => {
    if (!canShareTasks) {
      addNotification(translate(locale, 'ui.groupChatPage.taskSharingDisabledRole'), 'warning');
      return false;
    }
    if (!selectedGroup) return false;
    try {
      const posted = await postCard(API_URLS.chatSendTaskMessage, selectedGroup.id, { taskId });
      if (posted) pickers.closeTaskPicker();
      return posted;
    } catch (error) {
      logApiFailure('Error sending task message:', error);
      return false;
    }
  };

  const shareTicket = async (ticket: SupportTicket) => {
    if (!selectedGroup) return;
    try {
      const posted = await postCard(API_URLS.chatSendSupportTicketMessage, selectedGroup.id, { ticketId: ticket.id });
      if (posted) pickers.closeTicketPicker();
    } catch (error) {
      logApiFailure('Error sending support ticket message:', error);
    }
  };

  return { shareTask, shareTicket };
}

export type WorkItemSharing = ReturnType<typeof useWorkItemSharing>;
