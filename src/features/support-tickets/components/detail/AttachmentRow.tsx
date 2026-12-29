import React from 'react';
import { translate } from '@/i18n';
import { formatBusinessDateTime } from '@/lib/format/businessTime';
import type { CdnFile } from '../../types';
import { attachmentMeta } from '../../utils/attachmentMeta';

type Props = {
  file: CdnFile;
  locale: string;
  onDownload: (fileId: number, fileName: string) => void;
  onDelete: (fileId: number) => void;
};

export default function AttachmentRow({ file, locale, onDownload, onDelete }: Props) {
  const { icon, fileTypeLabel, sizeLabel } = attachmentMeta(file);
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-3 rounded-md border px-3 py-2 transition-colors bg-white border-slate-200 hover:border-slate-300 dark:bg-slate-800/50 dark:border-slate-700/50 dark:hover:border-slate-600">
      <div className="flex h-9 w-9 items-center justify-center rounded-md text-[11px] font-bold flex-shrink-0 bg-slate-50 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-0">
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p title={file.originalName} className="min-w-0 flex-1 truncate text-sm font-semibold text-tr-text-secondary">
            {file.originalName}
          </p>
          <span className="rounded-md px-2 py-0.5 text-[11px] font-semibold border bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700/70">
            {fileTypeLabel}
          </span>
        </div>
        <div className="support-secondary mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span>{sizeLabel}</span>
          <span aria-hidden="true">·</span>
          <span>{file.uploaderName}</span>
          <span aria-hidden="true">·</span>
          <time dateTime={file.uploadDate}>{formatBusinessDateTime(file.uploadDate, locale)}</time>
        </div>
      </div>
      <div className="flex shrink-0 gap-1.5 max-sm:ml-12">
        <button
          type="button"
          onClick={() => onDownload(file.id, file.originalName)}
          className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-900/50 dark:hover:bg-indigo-800/70 dark:text-indigo-200 dark:border-indigo-700/50"
        >
          {translate(locale, 'ui.supportTicketAttachmentsTab.download')}
        </button>
        <button
          type="button"
          onClick={() => onDelete(file.id)}
          className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border bg-red-50 hover:bg-red-100 text-red-600 border-red-200 dark:bg-red-900/30 dark:hover:bg-red-900/50 dark:text-red-400 dark:border-red-800/50"
        >
          {translate(locale, 'ui.supportTicketAttachmentsTab.delete')}
        </button>
      </div>
    </div>
  );
}
