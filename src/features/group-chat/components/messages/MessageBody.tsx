import type React from 'react';
import clsx from 'clsx';
import { translate, type Locale } from '@/i18n';
import type { ChatMessage, ParsedEmbedMessage } from '../../types';
import { ChatLinkPreviews } from './ChatLinkPreviews';
import type { ChatMessageRowActions } from './ChatMessageRow';
import { GroupActivityNotice } from './GroupActivityNotice';
import { SupportTicketEmbed, TaskEmbed } from './MessageEmbeds';
import { MessageReplyPreview } from './MessageReplyPreview';
import { SharedDocumentCard, SharedImageCard, type FileDownloadStates } from './SharedFileCard';

type MessageBodyProps = {
  message: ChatMessage;
  embed: ParsedEmbedMessage;
  isOwn: boolean;
  isDark: boolean;
  locale: Locale;
  allowTasks: boolean;
  fileDownloadState: FileDownloadStates;
  actions: Pick<
    ChatMessageRowActions,
    'download' | 'openLightbox' | 'openTask' | 'openTicket' | 'renderContent' | 'renderReplyExcerpt' | 'scrollToMessage'
  >;
  /** Reactions and the thread summary, under the content. */
  children: React.ReactNode;
};

function ResourceMessage({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={clsx('chat-resource-message relative w-full', className)}>{children}</div>;
}

/** Text (or a small embed the page renders inline), with the quoted message above and link previews below. */
function TextMessage({ message, isOwn, isDark, locale, allowTasks, actions, children }: MessageBodyProps) {
  const replyExcerpt = () => {
    if (message.replyToMessage) return actions.renderReplyExcerpt(message.replyToMessage);
    return message.replyToMessageId ? translate(locale, 'ui.chatMessageLifecycle.deletedReply') : '';
  };
  return (
    <div className="chat-message-content relative flex min-w-0 flex-col items-start">
      <div className="chat-message-bubble relative w-fit max-w-full min-w-0" data-own={isOwn}>
        <MessageReplyPreview
          message={message}
          isOwn={isOwn}
          locale={locale}
          excerpt={replyExcerpt()}
          onOpenReply={actions.scrollToMessage}
        />
        <div className="break-words leading-6 [overflow-wrap:anywhere]">{actions.renderContent(message)}</div>
      </div>
      <ChatLinkPreviews
        text={message.message}
        isDark={isDark}
        locale={locale}
        allowTasks={allowTasks}
        onOpenTask={actions.openTask}
        onOpenTicket={actions.openTicket}
      />
      {children}
    </div>
  );
}

/** What a message row shows for its message: a notice, a shared record or file, or text. */
export function MessageBody(props: MessageBodyProps) {
  const { message, embed, isDark, locale, fileDownloadState, actions, children } = props;
  switch (embed?.type) {
    case 'group_activity':
      return <GroupActivityNotice activity={embed.activity} sentAt={message.sentAt} locale={locale} />;
    case 'task':
      return (
        <ResourceMessage>
          <TaskEmbed task={embed.task} isDark={isDark} locale={locale} onOpen={actions.openTask} />
          {children}
        </ResourceMessage>
      );
    case 'support_ticket':
      return (
        <ResourceMessage>
          <SupportTicketEmbed ticket={embed.ticket} isDark={isDark} locale={locale} onOpen={actions.openTicket} />
          {children}
        </ResourceMessage>
      );
    case 'cdn_file': {
      const { file } = embed;
      const isImage = file.mimeType?.startsWith('image/');
      const card = {
        file,
        locale,
        downloading: fileDownloadState[file.id] === 'loading',
        onDownload: actions.download,
      };
      return (
        <ResourceMessage className={clsx('my-1.5', isImage ? 'chat-image-message' : 'chat-file-message')}>
          {isImage ? (
            <SharedImageCard {...card} isDark={isDark} onOpen={actions.openLightbox} />
          ) : (
            <SharedDocumentCard {...card} />
          )}
          {children}
        </ResourceMessage>
      );
    }
    default:
      return <TextMessage {...props} />;
  }
}
