import React from 'react';
import { translate } from '@/i18n';
import { UPLOAD_ACCEPT } from '@/lib/files/uploadTypes';
import type { PendingTicketAttachment } from '../../utils/createTicketWithAttachments';

type Props = {
  attachments: PendingTicketAttachment[];
  maxFileMb: number;
  /** Files can be taken out only until the ticket exists; after that they are being uploaded to it. */
  removable: boolean;
  locale: string;
  labelClassName: string;
  labelTone: string;
  onSelect: (files: File[]) => void;
  onRemove?: (requestId: string) => void;
  t: (key: string) => string;
};

/** File picker, drop area and upload states of the files that go with a new ticket. */
export default function NewTicketAttachments({
  attachments,
  maxFileMb,
  removable,
  locale,
  labelClassName,
  labelTone,
  onSelect,
  onRemove,
  t,
}: Props) {
  const [dragOver, setDragOver] = React.useState(false);
  return (
    <div>
      <span className={labelClassName}>{t('supportTickets.detail.attachments')}</span>
      <div
        className={`flex flex-col items-center gap-2 rounded-lg border border-dashed px-4 py-4 text-center transition sm:flex-row sm:text-left ${dragOver ? 'border-blue-500 bg-blue-50/60 dark:bg-blue-950/20' : 'border-slate-300 bg-slate-50/60 dark:border-slate-700 dark:bg-slate-900/40'}`}
        onDragOver={event => {
          event.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={event => {
          event.preventDefault();
          setDragOver(false);
          const files = Array.from(event.dataTransfer.files || []);
          if (files.length) onSelect(files);
        }}
      >
        <svg
          className="h-5 w-5 shrink-0 text-slate-400"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M12 16V4m0 0l-4 4m4-4l4 4M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2"
          />
        </svg>
        <span className={`min-w-0 flex-1 text-sm ${labelTone}`}>
          {translate(locale, 'ui.supportTicketAttachmentsTab.dropChooseFile')}
        </span>
        <label
          htmlFor="new-ticket-files"
          className="cursor-pointer rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          {translate(locale, 'ui.supportTicketAttachmentsTab.browseFiles')}
        </label>
        <input
          id="new-ticket-files"
          type="file"
          multiple
          accept={UPLOAD_ACCEPT}
          aria-label={t('supportTickets.detail.attachments')}
          aria-describedby="new-ticket-files-help"
          className="sr-only"
          onChange={event => {
            onSelect(Array.from(event.target.files || []));
            event.target.value = '';
          }}
        />
      </div>
      <p id="new-ticket-files-help" className="mt-2 text-xs support-secondary">
        {translate(locale, 'supportWave3.uploadHelp', { size: maxFileMb })}
      </p>
      <ul className="mt-2 space-y-2">
        {attachments.map(item => (
          <li key={item.requestId} className="flex min-w-0 items-center gap-2 text-xs">
            <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">{item.file.name}</span>
            <span>{translate(locale, `supportWave3.uploadStates.${item.status}`)}</span>
            {removable ? (
              <button
                type="button"
                onClick={() => onRemove?.(item.requestId)}
                aria-label={`${translate(locale, 'supportWave3.removeFile')}: ${item.file.name}`}
                className="shrink-0 rounded border px-2 py-1"
              >
                ×
              </button>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
