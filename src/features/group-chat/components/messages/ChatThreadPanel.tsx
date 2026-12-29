import React from 'react';
import clsx from 'clsx';
import { translate, type Locale } from '@/i18n';
import UserAvatar from '@/components/ui/UserAvatar';
import { getDateLocale } from '@/lib/format/localeFormatting';
import { parseBusinessTimestamp } from '@/lib/format/businessTime';
import { displayNameOf } from '../../utils/chatUserUtils';
import type { ChatMessage } from '../../types';

type ChatThreadPanelProps = {
  root: ChatMessage | null;
  replies: ChatMessage[];
  locale: Locale;
  isDark: boolean;
  sending: boolean;
  renderContent: (message: ChatMessage) => React.ReactNode;
  /** `alsoToChannel`: the reply shows in the conversation too, not only in the thread. */
  onSend: (text: string, alsoToChannel: boolean) => Promise<boolean>;
  onJumpToMessage: (messageId: string) => void;
  onClose: () => void;
};

const formatEntryTime = (sentAt: string, locale: Locale) =>
  parseBusinessTimestamp(sentAt).toLocaleString(getDateLocale(locale), {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

function ThreadEntry({
  message,
  isRoot = false,
  locale,
  isDark,
  renderContent,
  onJumpToMessage,
}: Pick<ChatThreadPanelProps, 'locale' | 'isDark' | 'renderContent' | 'onJumpToMessage'> & {
  message: ChatMessage;
  isRoot?: boolean;
}) {
  const sender = displayNameOf(message);
  return (
    <div className={clsx('chat-thread-entry flex gap-2.5 text-[14px]', isRoot && 'chat-thread-root')}>
      <UserAvatar
        displayName={sender}
        username={message.username}
        profileImageUrl={message.avatarUrl}
        size="sm"
        isDark={isDark}
      />
      <div className="min-w-0 flex-1">
        <div className="chat-message-author">
          <span className="chat-message-author-name">{sender}</span>
          <button
            type="button"
            className="chat-message-author-time hover:underline"
            onClick={() => onJumpToMessage(String(message.id))}
          >
            <time dateTime={message.sentAt}>{formatEntryTime(message.sentAt, locale)}</time>
          </button>
        </div>
        <div
          className={clsx(
            'break-words leading-6 [overflow-wrap:anywhere]',
            message.deliveryStatus === 'failed' && 'text-red-600 dark:text-red-400',
          )}
        >
          {renderContent(message)}
        </div>
      </div>
    </div>
  );
}

/**
 * Side panel with one message and every reply under it. Replies are ordinary conversation messages
 * that point at the root, so they also stay visible in the conversation itself.
 */
export function ChatThreadPanel({
  root,
  replies,
  locale,
  isDark,
  sending,
  renderContent,
  onSend,
  onJumpToMessage,
  onClose,
}: ChatThreadPanelProps) {
  const [draft, setDraft] = React.useState('');
  const [alsoToChannel, setAlsoToChannel] = React.useState(false);
  const inputRef = React.useRef<HTMLTextAreaElement>(null);
  const endRef = React.useRef<HTMLDivElement>(null);
  const rootId = root?.id;
  const repliesLabel =
    replies.length === 1
      ? translate(locale, 'chatThread.oneReply')
      : translate(locale, 'chatThread.replies', { count: replies.length });

  React.useEffect(() => {
    setDraft('');
    inputRef.current?.focus({ preventScroll: true });
  }, [rootId]);
  React.useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: 'end' });
  }, [replies.length, rootId]);

  const submit = async () => {
    const text = draft.trim();
    if (!text || sending || !root) return;
    setDraft('');
    const sent = await onSend(text, alsoToChannel);
    if (!sent) setDraft(current => current || text);
    inputRef.current?.focus({ preventScroll: true });
  };

  const entryProps = { locale, isDark, renderContent, onJumpToMessage };

  return (
    <aside
      aria-label={translate(locale, 'chatThread.title')}
      onKeyDown={event => {
        if (event.key === 'Escape' && !event.defaultPrevented) {
          event.preventDefault();
          onClose();
        }
      }}
      className="chat-detail-surface chat-thread-panel fixed bottom-0 right-0 top-14 z-40 flex w-full max-w-[420px] flex-col border-l shadow-xl 2xl:static 2xl:z-auto 2xl:w-[400px] 2xl:flex-shrink-0 2xl:shadow-none border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950"
    >
      <header className="flex h-[60px] flex-none items-center gap-2 border-b border-slate-200 pl-5 pr-3 dark:border-slate-800">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold text-tr-text-primary">{translate(locale, 'chatThread.title')}</h2>
          {root && <p className="text-[12px] text-tr-text-tertiary">{repliesLabel}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={translate(locale, 'chatThread.close')}
          title={translate(locale, 'chatThread.close')}
          className="ml-auto inline-flex h-9 w-9 items-center justify-center rounded-lg text-tr-text-secondary transition hover:bg-tr-surface-hover"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        {root ? (
          <>
            <ThreadEntry key={root.id} {...entryProps} message={root} isRoot />
            <div className="my-3 flex items-center gap-3 text-[12px] text-tr-text-tertiary" role="separator">
              <span>{repliesLabel}</span>
              <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            </div>
            {replies.length === 0 ? (
              <p className="text-[13px] text-tr-text-tertiary">{translate(locale, 'chatThread.noReplies')}</p>
            ) : (
              <div className="flex flex-col gap-3">
                {replies.map(reply => (
                  <ThreadEntry key={reply.id} {...entryProps} message={reply} />
                ))}
              </div>
            )}
            <div ref={endRef} />
          </>
        ) : (
          <p className="text-[13px] text-tr-text-tertiary">{translate(locale, 'chatThread.missing')}</p>
        )}
      </div>

      {root && (
        <form
          className="flex-none px-5 pb-5"
          onSubmit={event => {
            event.preventDefault();
            void submit();
          }}
        >
          <div className="rounded-xl border border-slate-300 focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-100 dark:border-slate-700 dark:focus-within:ring-blue-900/40">
            <textarea
              ref={inputRef}
              value={draft}
              rows={2}
              aria-label={translate(locale, 'chatThread.placeholder')}
              placeholder={translate(locale, 'chatThread.placeholder')}
              onChange={event => setDraft(event.target.value)}
              onKeyDown={event => {
                if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  void submit();
                }
              }}
              className="block max-h-40 w-full resize-none border-0 bg-transparent px-3.5 pb-1 pt-3 text-[14px] text-tr-text-primary outline-none placeholder:text-tr-text-tertiary"
            />
            <div className="flex items-center gap-2 px-2 pb-2">
              <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 pl-1.5 text-[12px] text-tr-text-secondary">
                <input
                  type="checkbox"
                  checked={alsoToChannel}
                  onChange={event => setAlsoToChannel(event.target.checked)}
                  className="h-3.5 w-3.5 flex-none rounded border-slate-300 text-blue-600 focus:ring-blue-500 dark:border-slate-600"
                />
                <span className="truncate">{translate(locale, 'chatThread.alsoToChannel')}</span>
              </label>
              <button
                type="submit"
                disabled={!draft.trim() || sending}
                className="h-8 rounded-lg bg-blue-600 px-3 text-[13px] font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {translate(locale, 'chatThread.send')}
              </button>
            </div>
          </div>
        </form>
      )}
    </aside>
  );
}
