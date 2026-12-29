import React from 'react';
import { UPLOAD_ACCEPT } from '@/lib/files/uploadTypes';
import { translate, translateFor } from '@/i18n';

type Props = {
  uploading: boolean;
  dragOver: boolean;
  setDragOver: React.Dispatch<React.SetStateAction<boolean>>;
  onUpload: (file: File) => void;
  locale: string;
};

/** Takes one file at a time, dropped or chosen; the plan limit is checked by the caller. */
export default function AttachmentDropzone({ uploading, dragOver, setDragOver, onUpload, locale }: Props) {
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const isTr = locale.toLowerCase().startsWith('tr');
  return (
    <div
      className={`relative rounded-md border border-dashed px-4 py-3 transition ${
        dragOver
          ? 'border-indigo-400 bg-indigo-50/90 dark:border-indigo-500 dark:bg-indigo-900/20'
          : 'border-slate-300 bg-white hover:border-slate-400 dark:border-slate-700 dark:bg-slate-900/35 dark:hover:border-slate-500'
      }`}
      onDragOver={e => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={e => {
        e.preventDefault();
        setDragOver(false);
        const file = e.dataTransfer.files[0];
        if (file) onUpload(file);
      }}
    >
      {uploading ? (
        <div className="flex flex-col items-center gap-2">
          <svg className="w-6 h-6 animate-spin text-indigo-500 dark:text-indigo-400" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
          </svg>
          <span role="status" className="support-secondary">
            {translate(locale, 'supportWorkspace.attachmentLoading')}
          </span>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-tr-border bg-tr-surface-muted text-tr-text-tertiary">
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
              />
            </svg>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-tr-text-secondary">
              {translate(locale, 'ui.supportTicketAttachmentsTab.dropChooseFile')}
            </p>
            <p className="mt-0.5 text-xs text-tr-text-tertiary">
              {translateFor(isTr, 'ui.supportTicketAttachmentsTab.planLimitApplies')} · JPG, PNG, GIF, WEBP, PDF, DOCX,
              XLSX, TXT
            </p>
          </div>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="rounded-md border px-3 py-1.5 text-xs font-semibold border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {translateFor(isTr, 'ui.supportTicketAttachmentsTab.browseFiles')}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            accept={UPLOAD_ACCEPT}
            onChange={e => {
              const file = e.target.files?.[0];
              if (file) onUpload(file);
              e.target.value = '';
            }}
          />
        </div>
      )}
    </div>
  );
}
