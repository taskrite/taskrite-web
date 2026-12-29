import clsx from 'clsx';
import { translate } from '@/i18n';
import type { ParsedEmbedMessage } from '../../types';
import { formatFileSize } from '../../utils/messages/messageFormatting';
import { CdnImage } from '../media/CdnImage';

export type FileDownloadStates = Record<number, 'idle' | 'loading' | 'error'>;
type SharedFile = Extract<ParsedEmbedMessage, { type: 'cdn_file' }>['file'];

function DownloadButton({
  label,
  loading,
  className,
  iconClassName,
  onClick,
}: {
  label: string;
  loading: boolean;
  className: string;
  iconClassName: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-busy={loading}
      disabled={loading}
      className={clsx('flex flex-shrink-0 items-center justify-center rounded-full transition', className)}
      title={label}
    >
      <svg className={iconClassName} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
        />
      </svg>
    </button>
  );
}

type FileCardProps = {
  file: SharedFile;
  locale: string;
  downloading: boolean;
  onDownload: (fileId: number, fileName: string) => void;
};

/** A photo shared in the conversation: the image itself, its name and a download button. */
export function SharedImageCard({
  file,
  locale,
  isDark,
  downloading,
  onDownload,
  onOpen,
}: FileCardProps & { isDark: boolean; onOpen: (fileId: number, fileName: string) => void }) {
  return (
    <div className="overflow-hidden rounded-xl border shadow-sm border-blue-100 bg-white dark:border-slate-800 dark:bg-slate-950/75">
      <CdnImage
        fileId={file.id}
        fileName={file.originalName}
        onOpen={() => onOpen(file.id, file.originalName)}
        isDark={isDark}
        className="max-w-full rounded-none shadow-none"
      />
      <div className="flex items-center justify-between gap-2 px-3 py-2">
        <span className="chat-file-name min-w-0 truncate" title={file.originalName}>
          {file.originalName} · {formatFileSize(file.fileSize)}
        </span>
        <DownloadButton
          label={translate(locale, 'groupChat.download')}
          loading={downloading}
          onClick={() => onDownload(file.id, file.originalName)}
          className="h-7 w-7 text-slate-400 hover:bg-blue-50 hover:text-blue-700 dark:text-slate-500 dark:hover:bg-slate-900 dark:hover:text-slate-300"
          iconClassName="w-3.5 h-3.5"
        />
      </div>
    </div>
  );
}

/** Any other file shared in the conversation. */
export function SharedDocumentCard({ file, locale, downloading, onDownload }: FileCardProps) {
  return (
    <div className="rounded-xl p-3 shadow-sm my-2 box-border w-full max-w-[44rem] overflow-hidden cursor-pointer rounded-md border p-2.5 transition-all bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/70 dark:bg-slate-950/70 dark:border-slate-800 dark:hover:border-slate-700 dark:hover:bg-slate-950/70">
      <div className="flex items-center gap-2.5">
        <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M7 7V5a2 2 0 012-2h6l5 5v11a2 2 0 01-2 2H9a2 2 0 01-2-2V7z"
            />
            <path strokeLinecap="round" strokeLinejoin="round" d="M14 3v5h5" />
          </svg>
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-tr-text-tertiary">
            {translate(locale, 'ui.groupChatPage.sharedDocument')}
          </p>
          <p title={file.originalName} className="truncate text-[13px] font-semibold text-tr-text-primary">
            {file.originalName}
          </p>
          <p className="mt-0.5 text-[11px] text-tr-text-tertiary">{formatFileSize(file.fileSize)}</p>
        </div>
        <DownloadButton
          label={translate(locale, 'groupChat.download')}
          loading={downloading}
          onClick={() => onDownload(file.id, file.originalName)}
          className="h-8 w-8 bg-blue-50 text-blue-700 hover:bg-blue-100 dark:bg-blue-500/15 dark:text-blue-200 dark:hover:bg-blue-500/20"
          iconClassName="w-4 h-4"
        />
      </div>
    </div>
  );
}
