import { translate } from '@/i18n';
import clsx from 'clsx';
import type { ChatMessage, MessageReaction } from '../../types';

type MessageReactionsProps = {
  message: ChatMessage;
  reactions?: MessageReaction[];
  locale: string;
  onToggleReaction: (message: ChatMessage, emoji: string) => void;
  onOpenEmojiPicker: (messageId: string, anchor: HTMLElement) => void;
};

export function MessageReactions({
  message,
  reactions,
  locale,
  onToggleReaction,
  onOpenEmojiPicker,
}: MessageReactionsProps) {
  if (!reactions || reactions.length === 0) return null;

  return (
    <div className="chat-reactions mt-1 flex min-w-0 flex-wrap items-center gap-1 px-0.5">
      {reactions.map((reaction, index) => (
        <button
          key={`${reaction.emoji}-${index}`}
          type="button"
          aria-pressed={reaction.hasReacted}
          aria-label={translate(locale, 'chatConversation.reaction', { emoji: reaction.emoji, count: reaction.count })}
          onClick={() => onToggleReaction(message, reaction.emoji)}
          className={clsx(
            'flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] transition shadow-sm',
            reaction.hasReacted
              ? 'border-blue-200 text-blue-700 bg-blue-50 dark:border-blue-500/60 dark:text-blue-200 dark:bg-blue-500/15'
              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300 dark:hover:bg-slate-800',
          )}
          title={reaction.users.join(', ')}
        >
          <span>{reaction.emoji}</span>
          <span className="font-semibold">{reaction.count}</span>
        </button>
      ))}
      <button
        type="button"
        onClick={event => onOpenEmojiPicker(message.id, event.currentTarget)}
        className="flex h-6 min-w-[24px] items-center justify-center rounded-full border px-1.5 text-[11px] transition border-slate-300 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
        title={translate(locale, 'ui.messageReactions.addReaction')}
        aria-label={translate(locale, 'ui.messageReactions.addReaction2')}
      >
        <span>{'\u{1F642}'}</span>
      </button>
    </div>
  );
}
