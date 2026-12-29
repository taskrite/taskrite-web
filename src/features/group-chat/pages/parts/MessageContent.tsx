import React from 'react';
import { useNotification } from '@/context/NotificationContext';
import { translate } from '@/i18n';
import { CdnImage } from '../../components/media/CdnImage';
import {
  CodeEmbed,
  GifEmbed,
  PollDisabledEmbed,
  SupportTicketEmbed,
  TaskEmbed,
} from '../../components/messages/MessageEmbeds';
import type { ChatMessage } from '../../types';
import { parseEmbedMessage } from '../../utils/messages/messageFormatting';
import { MessageText, type MessageTextContext } from './MessageText';

type MessageContentProps = {
  message: ChatMessage;
  isDark: boolean;
  textContext: MessageTextContext;
  onOpenTask: (taskId: string | number) => void;
  onOpenTicket: (ticketId: string | number) => void;
  onOpenLightbox: (fileId: number, fileName: string) => void;
};

/** What a message says: its text, or the card it carries. */
export const MessageContent: React.FC<MessageContentProps> = ({
  message,
  isDark,
  textContext,
  onOpenTask,
  onOpenTicket,
  onOpenLightbox,
}) => {
  const { addNotification } = useNotification();
  const { locale } = textContext;
  if (message.deletedAt)
    return <span className="italic text-tr-text-tertiary">{translate(locale, 'ui.chatMessageLifecycle.deleted')}</span>;

  const embed = parseEmbedMessage(message.message);
  switch (embed?.type) {
    case 'poll':
      return <PollDisabledEmbed locale={locale} />;
    case 'task':
      return <TaskEmbed task={embed.task} isDark={isDark} locale={locale} onOpen={onOpenTask} />;
    case 'support_ticket':
      return <SupportTicketEmbed ticket={embed.ticket} isDark={isDark} locale={locale} onOpen={onOpenTicket} />;
    case 'cdn_file': {
      const { id, originalName } = embed.file;
      return (
        <CdnImage fileId={id} fileName={originalName} onOpen={() => onOpenLightbox(id, originalName)} isDark={isDark} />
      );
    }
    case 'code':
      return <CodeEmbed code={embed.code} isDark={isDark} locale={locale} onNotify={addNotification} />;
    case 'gif':
      return <GifEmbed gif={embed.gif} locale={locale} />;
    default:
      return <MessageText text={message.message} context={textContext} />;
  }
};
