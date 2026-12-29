import React from 'react';
import clsx from 'clsx';
import { translate, type Locale } from '@/i18n';
import UserAvatar from '@/components/ui/UserAvatar';
import { getDateLocale } from '@/lib/format/localeFormatting';
import type { ChatMessage } from '../../types';
import { formatClockTime } from '../../utils/chatDates';
import { displayNameOf } from '../../utils/chatUserUtils';
import { parseEmbedMessage } from '../../utils/messages/messageFormatting';
import { isCanonicalChatMessageId } from '../../utils/messages/messageMerging';
import type { PresenceStatus } from '../../utils/presence/presenceState';
import { MessageReactions } from '../reactions/MessageReactions';
import type { FileDownloadStates } from './SharedFileCard';
import { MessageActionToolbar } from './MessageActionToolbar';
import { MessageBody } from './MessageBody';
import { MessageStatusLine } from './MessageStatusLine';
import { MessageThreadSummary } from './MessageThreadSummary';

/**
 * Callbacks a message row needs from the chat page. The page passes one object whose identity never
 * changes and whose methods forward to the page's latest handlers, so rows can be memoized without
 * holding stale closures (reply target, selected conversation, sending lock, ...).
 */
export type ChatMessageRowActions = {
  registerElement: (messageId: string, element: HTMLDivElement | null) => void;
  openContextMenu: (event: React.MouseEvent, messageId: string) => void;
  openContextMenuFromKeyboard: (event: React.KeyboardEvent, messageId: string) => void;
  openEmojiPicker: (messageId: string, anchor?: HTMLElement | { x: number; y: number }) => void;
  openActions: (messageId: string, anchor: HTMLButtonElement) => void;
  startReply: (message: ChatMessage) => void;
  toggleReaction: (message: ChatMessage, emoji: string) => void;
  scrollToMessage: (messageId: string) => void;
  /** Opens a new task prefilled from the message. */
  createTask: (message: ChatMessage) => void;
  /** Removes a message that could not be sent from this device's history. */
  discard: (message: ChatMessage) => void;
  /** Opens the reply thread of a message in the side panel. */
  openThread: (messageId: string) => void;
  retry: (message: ChatMessage) => void;
  download: (fileId: number, fileName: string) => void;
  openLightbox: (fileId: number, fileName: string) => void;
  openTask: (taskId: string | number) => void;
  openTicket: (ticketId: string | number) => void;
  renderContent: (message: ChatMessage) => React.ReactNode;
  renderReplyExcerpt: (text: string) => React.ReactNode;
};

export type ChatMessageRowProps = {
  message: ChatMessage;
  /** Day divider text shown above the row, or null when the previous message is on the same day. */
  dayLabel: string | null;
  isOwn: boolean;
  isCompactSequence: boolean;
  showTimestamp: boolean;
  hasOpenOverlay: boolean;
  menuOpen: boolean;
  isHighlighted: boolean;
  /** The selected search result: marked with a yellow band until the search closes. */
  searchHit?: boolean;
  threadReplies: ChatMessage[];
  /** This message's reply thread is open in the side panel. */
  threadOpen?: boolean;
  presence: PresenceStatus;
  fileDownloadState: FileDownloadStates;
  retryDisabled: boolean;
  isDark: boolean;
  locale: Locale;
  allowTasks: boolean;
  conversationIdentity: string | null;
  /**
   * Changes whenever `actions.renderContent` would render differently for the same message
   * (for example when the mention directory loads), so the memoized row re-renders.
   */
  contentRevision: unknown;
  actions: ChatMessageRowActions;
};

function DayDivider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 py-1">
      <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
      <span className="chat-day-label">{label}</span>
      <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
    </div>
  );
}

function ChatMessageRowComponent({
  message,
  dayLabel,
  isOwn,
  isCompactSequence,
  showTimestamp,
  hasOpenOverlay,
  menuOpen,
  isHighlighted,
  searchHit = false,
  threadReplies,
  threadOpen = false,
  presence,
  fileDownloadState,
  retryDisabled,
  isDark,
  locale,
  allowTasks,
  conversationIdentity,
  actions,
}: ChatMessageRowProps) {
  const sender = displayNameOf(message);
  const time = formatClockTime(message.sentAt, getDateLocale(locale));
  const embed = parseEmbedMessage(message.message);
  const isNotice = embed?.type === 'group_activity';
  const isPersisted = isCanonicalChatMessageId(message.id);
  const interactive = !isNotice && isPersisted;
  // A deleted message has nothing left to react to or reply to.
  const showToolbar = interactive && !message.deletedAt;
  const downloadFailed = embed?.type === 'cdn_file' && fileDownloadState[embed.file.id] === 'error';

  return (
    <>
      {dayLabel !== null && <DayDivider label={dayLabel} />}
      <div
        ref={element => actions.registerElement(message.id, element)}
        data-conversation-identity={conversationIdentity ?? undefined}
        data-message-id={message.id}
        data-source={isOwn ? 'self' : 'signalr'}
        data-continuation={isCompactSequence || undefined}
        onContextMenu={interactive ? event => actions.openContextMenu(event, message.id) : undefined}
        onKeyDown={interactive ? event => actions.openContextMenuFromKeyboard(event, message.id) : undefined}
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a message is focusable so its action menu opens from the keyboard (Shift+F10 / context menu key).
        tabIndex={interactive ? 0 : undefined}
        data-layout="flat"
        className={clsx(
          'chat-message-row group relative flex w-full min-w-0 outline-none transition-colors',
          isNotice ? 'justify-center' : 'gap-3',
          hasOpenOverlay ? 'z-30' : 'z-0',
          (isHighlighted || threadOpen) && !searchHit && 'rounded-lg bg-blue-50 dark:bg-blue-900/25',
          searchHit && 'chat-message-search-hit rounded-lg',
        )}
      >
        {/* Flat rows (as in Slack/Teams channels): avatar gutter, then name and time, then the content.
            Follow-up messages from the same person keep the gutter and show their time there on hover. */}
        {!isNotice && (
          <div className="chat-message-gutter" aria-hidden={isCompactSequence || undefined}>
            {isCompactSequence ? (
              <time className="chat-message-gutter-time" dateTime={message.sentAt}>
                {time}
              </time>
            ) : (
              <UserAvatar
                displayName={sender}
                username={message.username}
                profileImageUrl={message.avatarUrl}
                size="md"
                presence={presence}
                isDark={isDark}
              />
            )}
          </div>
        )}
        {showToolbar && (
          <MessageActionToolbar
            message={message}
            isOwn={isOwn}
            isDark={isDark}
            locale={locale}
            onReact={actions.openEmojiPicker}
            onReply={actions.startReply}
            onCreateTask={allowTasks && !embed && message.message.trim() ? actions.createTask : undefined}
            onQuickReact={actions.toggleReaction}
            onMore={actions.openActions}
            menuOpen={menuOpen}
          />
        )}
        <div className={clsx('chat-message-body min-w-0', isNotice ? 'w-full' : 'flex-1')}>
          {!isNotice && !isCompactSequence && (
            <div className="chat-message-author">
              <span className="chat-message-author-name">{sender}</span>
              <time dateTime={message.sentAt}>{time}</time>
            </div>
          )}
          <MessageBody
            message={message}
            embed={embed}
            isOwn={isOwn}
            isDark={isDark}
            locale={locale}
            allowTasks={allowTasks}
            fileDownloadState={fileDownloadState}
            actions={actions}
          >
            <MessageReactions
              message={message}
              reactions={message.reactions}
              locale={locale}
              onToggleReaction={actions.toggleReaction}
              onOpenEmojiPicker={actions.openEmojiPicker}
            />
            <MessageThreadSummary
              replies={threadReplies}
              locale={locale}
              onOpenThread={() => actions.openThread(String(message.id))}
              open={threadOpen}
            />
          </MessageBody>
          {!isNotice && (
            <MessageStatusLine
              message={message}
              isOwn={isOwn}
              visible={showTimestamp}
              authorAndTime={isCompactSequence ? `${sender}, ${time}` : null}
              retryDisabled={retryDisabled}
              locale={locale}
              onRetry={actions.retry}
              onDiscard={actions.discard}
            />
          )}
          {downloadFailed && (
            <p className="chat-file-error" role="status">
              {translate(locale, 'chatConversation.downloadError')}
            </p>
          )}
        </div>
      </div>
    </>
  );
}

/**
 * One chat history row. Memoized so composer keystrokes (page-level `input` state) do not
 * re-render the message list; everything the row shows comes in through props.
 */
export const ChatMessageRow = React.memo(ChatMessageRowComponent);
ChatMessageRow.displayName = 'ChatMessageRow';
