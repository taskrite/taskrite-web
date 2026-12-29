import React from 'react';
import ForumOutlined from '@/components/icons/material/ForumOutlined';
import type { SharedConversationTask, SharedConversationTicket } from '../../../types';
import { chatPanelText } from '../../../utils/chatPanelText';
import { ChatListWindow } from '../../ChatListWindow';
import { SupportTicketEmbed, TaskEmbed } from '../../messages/MessageEmbeds';
import { DayGroups } from './DayGroups';

type Props = {
  tasks: SharedConversationTask[];
  tickets: SharedConversationTicket[];
  limit: number;
  onMore: () => void;
  isDark: boolean;
  locale: string;
  onOpenTask: (taskId: number) => void;
  onOpenTicket: (ticketId: number) => void;
  onScrollToMessage: (messageId: string) => void;
};

/** Shared tasks and requests; the two headings only appear when there are both. */
export function SharedWorkList({
  tasks,
  tickets,
  limit,
  onMore,
  isDark,
  locale,
  onOpenTask,
  onOpenTicket,
  onScrollToMessage,
}: Props) {
  const t = (key: string) => chatPanelText(locale, key);
  const hasBoth = tasks.length > 0 && tickets.length > 0;
  const workItem = (id: number, messageId: number | undefined, card: React.ReactNode) => (
    <div key={id} className="chat-shared-work-item">
      {card}
      {messageId ? (
        <button type="button" className="chat-work-jump" onClick={() => onScrollToMessage(String(messageId))}>
          <ForumOutlined fontSize="inherit" aria-hidden="true" />
          {t('goToMessage')}
        </button>
      ) : null}
    </div>
  );
  return (
    <div>
      {hasBoth && (
        <h4 className="chat-shared-kind">
          {t('tabTasks')} · {tasks.length}
        </h4>
      )}
      <DayGroups items={tasks.slice(0, limit)} dateOf={task => task.sharedAt} locale={locale}>
        {task =>
          workItem(
            task.taskId,
            task.sharedMessageId,
            <TaskEmbed task={task} isDark={isDark} locale={locale} onOpen={onOpenTask} />,
          )
        }
      </DayGroups>
      {hasBoth && (
        <h4 className="chat-shared-kind">
          {t('tabTickets')} · {tickets.length}
        </h4>
      )}
      <DayGroups items={tickets.slice(0, limit)} dateOf={ticket => ticket.sharedAt} locale={locale}>
        {ticket =>
          workItem(
            ticket.id,
            ticket.sharedMessageId,
            <SupportTicketEmbed ticket={ticket} isDark={isDark} locale={locale} onOpen={onOpenTicket} />,
          )
        }
      </DayGroups>
      <ChatListWindow count={Math.max(tasks.length, tickets.length)} limit={limit} onMore={onMore} locale={locale} />
    </div>
  );
}
