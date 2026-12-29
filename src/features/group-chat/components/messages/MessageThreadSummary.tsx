import { translate } from '@/i18n';
import type { ChatMessage } from '../../types';
import { formatClockTime } from '../../utils/chatDates';

type MessageThreadSummaryProps = {
  replies: ChatMessage[];
  locale: string;
  onOpenThread: () => void;
  /** The thread is already open in the side panel. */
  open?: boolean;
};

export function MessageThreadSummary({ replies, locale, onOpenThread, open = false }: MessageThreadSummaryProps) {
  if (replies.length === 0) return null;

  const latestReply = replies.at(-1);

  return (
    <button
      type="button"
      onClick={onOpenThread}
      aria-expanded={open}
      className="mt-1 inline-flex items-center gap-2 rounded-full px-2 py-0.5 text-[11px] font-medium transition text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
    >
      <span>
        {replies.length} {translate(locale, 'ui.messageThreadSummary.replies')}
      </span>
      {latestReply && (
        <span className="text-[11px] text-tr-text-tertiary">
          {translate(locale, 'ui.messageThreadSummary.lastReply')} {formatClockTime(latestReply.sentAt)}
        </span>
      )}
    </button>
  );
}
