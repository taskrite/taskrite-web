import { translate } from '@/i18n';
import { displayNameOf } from '../../utils/chatUserUtils';
import type { ChatMessage } from '../../types';

type ComposerReplyPreviewProps = {
  message: ChatMessage;
  locale: string;
  onCancel: () => void;
};

export function ComposerReplyPreview({ message, locale, onCancel }: ComposerReplyPreviewProps) {
  return (
    <div className="mx-3 mt-2 flex min-h-[42px] items-center gap-2 rounded-md border px-2.5 py-1.5 border-blue-200 bg-blue-50/80 dark:border-blue-500/20 dark:bg-blue-500/10">
      <div className="h-7 w-1 rounded-full bg-blue-500 dark:bg-blue-400" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[11px] font-semibold text-blue-700 dark:text-blue-300">
          {translate(locale, 'ui.composerReplyPreview.replying')}{' '}
          <span className="text-slate-800 dark:text-slate-200">{displayNameOf(message)}</span>
        </p>
        <p className="mt-0.5 truncate text-[12px] text-slate-600 dark:text-slate-400">{message.message}</p>
      </div>
      <button
        type="button"
        onClick={onCancel}
        className="rounded-md p-1 transition text-slate-500 hover:bg-white hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        aria-label={translate(locale, 'ui.composerReplyPreview.cancelReply')}
        title={translate(locale, 'ui.composerReplyPreview.cancelReply2')}
      >
        <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}
