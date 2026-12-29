import React from 'react';
import clsx from 'clsx';
import RequestErrorNotice from '@/components/feedback/RequestErrorNotice';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { translate } from '@/i18n';
import { ChatMessageRow, type ChatMessageRowActions } from '../../components/messages/ChatMessageRow';
import type { MentionDirectory } from '../../hooks/logic/mentionDirectory';
import type { ChatSearch } from '../../hooks/useChatSearch';
import type { FeedScroll } from '../../hooks/useFeedScroll';
import type { MessageHistory } from '../../hooks/useMessageHistory';
import type { MessageIdentity } from '../../hooks/useMessageIdentity';
import type { MessageStore } from '../../hooks/useMessageStore';
import type { MessageThread } from '../../hooks/useMessageThread';
import type { ChatMessage } from '../../types';
import { formatMessageDayLabel, isSameCalendarDay } from '../../utils/dateFormatting';
import { getMessageGroupingInfo } from '../../utils/messages/messagePresentation';
import type { PresenceStatus } from '../../utils/presence/presenceState';

/** Asking again does not help when the user may not (or no longer can) read the conversation. */
const FINAL_FAILURES = [401, 403, 404];

type MessageFeedProps = {
  store: MessageStore;
  history: MessageHistory;
  identity: Pick<MessageIdentity, 'isMessageOwn' | 'areSameSender'>;
  thread: MessageThread;
  search: Pick<ChatSearch, 'open' | 'hitId'>;
  highlightedMessageId: string | null;
  /** The first message that was unread when the conversation was opened. */
  unreadMarkerId: string | null;
  /** The message whose menu is open, and the one a reaction is picked for. */
  menuMessageId: string | undefined;
  reactingMessageId: string | null | undefined;
  statusOf: (username?: string) => PresenceStatus;
  fileDownloadState: Record<number, 'idle' | 'loading' | 'error'>;
  sending: boolean;
  allowTasks: boolean;
  mentionDirectory: MentionDirectory;
  actions: ChatMessageRowActions;
};

type HistoryStatusProps = Pick<MessageFeedProps, 'history' | 'store'>;

/** What stands above the messages: a failed read, the older messages, or that there are none yet. */
const HistoryStatus: React.FC<HistoryStatusProps> = ({
  history: { loading, loadingOlder, hasOlder, retry, loadOlder },
  store: { failure, messages },
}) => {
  const { locale } = useI18n();
  return (
    <>
      {failure && (
        <RequestErrorNotice
          source="chatMessages"
          status={failure.status}
          onRetry={FINAL_FAILURES.includes(failure.status ?? 0) ? undefined : retry}
        />
      )}
      {(loading || loadingOlder || hasOlder) && (
        <div className="sticky top-0 z-10 flex justify-center pb-2">
          {loading || loadingOlder ? (
            <span className="chat-history-control" role="status">
              {translate(
                locale,
                loading ? 'ui.groupChatPage.loadingMessages' : 'ui.groupChatPage.loadingOlderMessages',
              )}
            </span>
          ) : (
            <button type="button" className="chat-history-control" onClick={() => void loadOlder()}>
              {translate(locale, 'chatConversation.older')}
            </button>
          )}
        </div>
      )}
      {!loading && !failure && messages.length === 0 && (
        <div className="chat-empty">
          <strong>{translate(locale, 'chatConversation.empty')}</strong>
          <p>{translate(locale, 'chatConversation.emptyHint')}</p>
        </div>
      )}
    </>
  );
};

const UnreadMarker: React.FC = () => {
  const { locale } = useI18n();
  const label = translate(locale, 'chatConversation.unreadMarker');
  return (
    <div className="chat-unread-marker" role="separator" aria-label={label}>
      <span>{label}</span>
    </div>
  );
};

/** The open conversation's messages. Thread-only replies live in their thread; here the root shows their count. */
export const MessageFeed: React.FC<MessageFeedProps> = ({
  store,
  history,
  identity: { isMessageOwn, areSameSender },
  thread,
  search,
  highlightedMessageId,
  unreadMarkerId,
  menuMessageId,
  reactingMessageId,
  statusOf,
  fileDownloadState,
  sending,
  allowTasks,
  mentionDirectory,
  actions,
}) => {
  const { locale } = useI18n();
  const { theme } = useTheme();
  const { messages, selectedIdentity } = store;
  const feedMessages = React.useMemo(() => messages.filter(message => !message.threadOnly), [messages]);

  const renderRow = (message: ChatMessage, index: number) => {
    const previous = feedMessages[index - 1] ?? null;
    const next = feedMessages[index + 1] ?? null;
    const isOwn = isMessageOwn(message);
    const grouping = getMessageGroupingInfo(previous, message, next, { areSameSender, isSameCalendarDay });
    const startsDay = !previous || !isSameCalendarDay(previous.sentAt, message.sentAt);
    return (
      <React.Fragment key={message.id}>
        {unreadMarkerId === message.id && <UnreadMarker />}
        <ChatMessageRow
          message={message}
          dayLabel={startsDay ? formatMessageDayLabel(message.sentAt, locale) : null}
          isOwn={isOwn}
          isCompactSequence={grouping.continuesGroup}
          showTimestamp={grouping.endsGroup || isOwn}
          hasOpenOverlay={reactingMessageId === message.id}
          menuOpen={menuMessageId === message.id}
          isHighlighted={highlightedMessageId === message.id}
          searchHit={search.open && search.hitId === message.id}
          threadReplies={thread.repliesTo(message.id)}
          threadOpen={thread.rootId === message.id}
          presence={statusOf(message.username)}
          fileDownloadState={fileDownloadState}
          retryDisabled={message.deliveryStatus === 'failed' && sending}
          isDark={theme === 'dark'}
          locale={locale}
          allowTasks={allowTasks}
          conversationIdentity={selectedIdentity}
          contentRevision={mentionDirectory}
          actions={actions}
        />
      </React.Fragment>
    );
  };

  return (
    <>
      <HistoryStatus history={history} store={store} />
      {feedMessages.map(renderRow)}
    </>
  );
};

type FeedViewportProps = {
  feed: Pick<FeedScroll, 'containerRef' | 'endRef'>;
  onScroll: () => void;
  onDismissMenu: () => void;
  children: React.ReactNode;
};

/** The scrolling area of the messages. Moving it closes the menu of a message, which would no longer be next to it. */
export const FeedViewport: React.FC<FeedViewportProps> = ({
  feed: { containerRef, endRef },
  onScroll,
  onDismissMenu,
  children,
}) => {
  const { locale } = useI18n();
  const { theme } = useTheme();
  return (
    <div
      ref={containerRef}
      onScroll={onScroll}
      onWheel={onDismissMenu}
      onTouchMove={onDismissMenu}
      className={clsx(
        'chat-history min-h-0 flex-1 overflow-y-auto px-2.5 py-4 sm:px-4 lg:px-6',
        getWorkspaceStyles(theme).pageBg,
      )}
      role="region"
      aria-label={translate(locale, 'chatConversation.history')}
    >
      <div className="mx-auto flex w-full flex-col chat-reading-rail">
        {children}
        <div />
        <div ref={endRef} aria-hidden="true" className="h-px w-full" />
      </div>
    </div>
  );
};

/** Offers the way back down when messages arrived below what the reader sees. */
export const NewMessagesButton: React.FC<{ count: number; onClick: () => void }> = ({ count, onClick }) => {
  const { locale } = useI18n();
  return (
    <div className="pointer-events-none absolute bottom-24 right-4 z-20 sm:right-5">
      <button
        type="button"
        onClick={onClick}
        className={clsx(
          'pointer-events-auto inline-flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-semibold shadow-sm transition focus:outline-none focus:ring-2',
          'border-slate-200 bg-white/95 text-slate-800 focus:ring-blue-300 dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-100 dark:focus:ring-blue-500/60',
        )}
        aria-live="polite"
      >
        <span aria-hidden="true">{'\u2193'}</span>
        <span>{translate(locale, 'auto.groupChat_newMessages', { count, suffix: count === 1 ? '' : 's' })}</span>
      </button>
    </div>
  );
};
