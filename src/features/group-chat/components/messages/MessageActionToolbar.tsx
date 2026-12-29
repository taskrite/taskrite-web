import { translate } from '@/i18n';
import type { MouseEventHandler, ReactNode } from 'react';
import type { ChatMessage } from '../../types';

type MessageActionToolbarProps = {
  message: ChatMessage;
  isOwn: boolean;
  isDark: boolean;
  locale: string;
  onReact: (messageId: string, anchor: HTMLElement) => void;
  onReply: (message: ChatMessage) => void;
  /** Shown only where the message can become a task. */
  onCreateTask?: (message: ChatMessage) => void;
  onMore: (messageId: string, anchor: HTMLButtonElement) => void;
  /** One-click reactions; omitted when the message cannot be reacted to. */
  onQuickReact?: (message: ChatMessage, emoji: string) => void;
  menuOpen: boolean;
};

/** The reactions people use most in work conversations: agree, done, looking at it. */
export const QUICK_REACTIONS = ['👍', '✅', '👀'] as const;

/** Side of the message bubble the toolbar sits on: the outer edge, so it never covers the conversation centre. */
export function getMessageActionToolbarPlacement(isOwn: boolean) {
  return isOwn ? 'end' : 'start';
}

const icon = (path: ReactNode) => (
  <svg
    className="h-4 w-4"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {path}
  </svg>
);

/**
 * Hover/focus toolbar of a chat message. Compact and attached to the top corner of the bubble (as in Teams or
 * Slack): quick reactions first, then reply, emoji picker and the full action menu. Uses design-system tokens,
 * so light and dark themes look the same, and every button has a visible tooltip plus an accessible name.
 */
export function MessageActionToolbar({
  message,
  isOwn,
  locale,
  onReact,
  onReply,
  onCreateTask,
  onMore,
  onQuickReact,
  menuOpen,
}: MessageActionToolbarProps) {
  const actions: Array<{ key: string; label: string; icon: ReactNode; onClick: MouseEventHandler<HTMLButtonElement> }> =
    [
      {
        key: 'reply',
        label: translate(locale, 'ui.groupChatPage.reply'),
        onClick: () => onReply(message),
        icon: icon(<path d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />),
      },
      ...(onCreateTask
        ? [
            {
              key: 'task',
              label: translate(locale, 'chatConversation.createTaskFromMessage'),
              onClick: () => onCreateTask(message),
              icon: icon(
                <>
                  <rect x="4" y="4" width="16" height="16" rx="3" />
                  <path d="M12 8v8M8 12h8" />
                </>,
              ),
            },
          ]
        : []),
      {
        key: 'react',
        label: translate(locale, 'ui.groupChatPage.addReaction'),
        onClick: event => onReact(message.id, event.currentTarget),
        icon: icon(
          <>
            <circle cx="12" cy="12" r="9" />
            <path d="M8.5 14.5s1.3 1.8 3.5 1.8 3.5-1.8 3.5-1.8" />
            <path d="M9 9.5h.01M15 9.5h.01" strokeWidth="2.6" />
          </>,
        ),
      },
      {
        key: 'more',
        label: translate(locale, 'chatConversation.more'),
        onClick: event => onMore(message.id, event.currentTarget),
        icon: icon(
          <>
            <circle cx="5" cy="12" r="1" fill="currentColor" />
            <circle cx="12" cy="12" r="1" fill="currentColor" />
            <circle cx="19" cy="12" r="1" fill="currentColor" />
          </>,
        ),
      },
    ];

  return (
    <div
      className="chat-message-tools"
      data-side={getMessageActionToolbarPlacement(isOwn)}
      role="group"
      aria-label={translate(locale, 'chatConversation.actions')}
    >
      {onQuickReact && (
        <>
          {QUICK_REACTIONS.map(emoji => {
            const label = translate(locale, 'ui.chatMessageTools.reactWith', { emoji });
            return (
              <span key={emoji} className="chat-tool" data-action="quick-react">
                <button
                  type="button"
                  className="chat-tool-button chat-tool-emoji"
                  aria-label={label}
                  onClick={() => onQuickReact(message, emoji)}
                >
                  <span aria-hidden="true">{emoji}</span>
                </button>
                <span className="chat-tool-tip" aria-hidden="true">
                  {label}
                </span>
              </span>
            );
          })}
          <span className="chat-tool-divider" aria-hidden="true" />
        </>
      )}
      {actions.map(action => (
        <span key={action.key} className="chat-tool" data-action={action.key}>
          <button
            type="button"
            onClick={action.onClick}
            className="chat-tool-button"
            aria-label={action.label}
            aria-haspopup={action.key === 'more' ? 'menu' : undefined}
            aria-expanded={action.key === 'more' ? menuOpen : undefined}
          >
            {action.icon}
          </button>
          <span className="chat-tool-tip" aria-hidden="true">
            {action.label}
          </span>
        </span>
      ))}
    </div>
  );
}
