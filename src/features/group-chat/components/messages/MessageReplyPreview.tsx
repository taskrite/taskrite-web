import { translate } from '@/i18n';
import type React from 'react';
import { buildChatDisplayName } from '../../utils/chatUserUtils';
import type { ChatMessage } from '../../types';

type MessageReplyPreviewProps = {
  message: ChatMessage;
  isOwn?: boolean;
  locale: string;
  excerpt: React.ReactNode;
  onOpenReply: (messageId: string) => void;
};

export function MessageReplyPreview({
  message,
  isOwn: _isOwn = false,
  locale,
  excerpt,
  onOpenReply,
}: MessageReplyPreviewProps) {
  if (
    !message.replyToMessage ||
    !(
      message.replyToUsername ||
      message.replyToName ||
      message.replyToSurname ||
      message.replyToMessageId !== undefined
    )
  ) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={() => {
        if (message.replyToMessageId !== undefined && message.replyToMessageId !== null) {
          onOpenReply(String(message.replyToMessageId));
        }
      }}
      className="mb-2 grid w-full min-w-0 grid-cols-[2px_minmax(0,1fr)] gap-2 rounded-lg px-2.5 py-2 text-left text-[11px] transition bg-slate-900/5 text-slate-500 hover:bg-slate-900/10 hover:text-slate-700 dark:bg-white/5 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-300"
    >
      <span className="rounded-full bg-blue-500/75 dark:bg-blue-400/75" />
      <div className="min-w-0">
        <div className="flex min-w-0 items-center gap-1.5 leading-4">
          <span className="shrink-0 text-tr-text-tertiary">{translate(locale, 'ui.messageReplyPreview.replying')}</span>
          <span className="truncate font-semibold text-slate-800 dark:text-slate-200">
            {buildChatDisplayName(message.replyToName, message.replyToSurname, message.replyToUsername ?? '')}
          </span>
        </div>
        <div className="mt-0.5 max-w-full truncate text-[12px] leading-4 text-tr-text-tertiary">{excerpt}</div>
      </div>
    </button>
  );
}
