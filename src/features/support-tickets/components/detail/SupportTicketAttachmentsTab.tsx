import React from 'react';
import { translate } from '@/i18n';
import type { CdnFile } from '../../types';
import AttachmentDropzone from './AttachmentDropzone';
import AttachmentRow from './AttachmentRow';

type SupportTicketAttachmentsTabProps = {
  cdnDragOver: boolean;
  cdnFiles: CdnFile[];
  cdnUploading: boolean;
  handleCdnDelete: (fileId: number) => void;
  handleCdnUpload: (file: File) => void;
  handleDownloadCdnFile: (fileId: number, fileName: string) => void;
  isDark: boolean;
  loadingCdnFiles: boolean;
  locale: string;
  setCdnDragOver: React.Dispatch<React.SetStateAction<boolean>>;
};

export default function SupportTicketAttachmentsTab({
  cdnDragOver,
  cdnFiles,
  cdnUploading,
  handleCdnDelete,
  handleCdnUpload,
  handleDownloadCdnFile,
  loadingCdnFiles,
  locale,
  setCdnDragOver,
}: SupportTicketAttachmentsTabProps) {
  const renderFiles = () => {
    if (loadingCdnFiles)
      return (
        <div className="flex items-center justify-center py-8 text-tr-text-tertiary">
          <svg className="w-5 h-5 animate-spin mr-2" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
          </svg>
          <span className="text-sm">{translate(locale, 'common.loading')}</span>
        </div>
      );
    if (cdnFiles.length === 0)
      return (
        <div className="rounded-lg border px-5 py-4 border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/45">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white text-slate-400 border border-slate-200 dark:bg-slate-800 dark:text-slate-500 dark:border-0">
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M9 13h6m-3-3v6m-9 1V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"
                />
              </svg>
            </div>
            <div>
              <p className="text-sm font-semibold text-tr-text-secondary">
                {translate(locale, 'ui.supportTicketAttachmentsTab.noDocumentsYet')}
              </p>
              <p className="mt-1 text-xs text-tr-text-tertiary">
                {translate(locale, 'ui.supportTicketAttachmentsTab.uploadFirstFileEnrich')}
              </p>
            </div>
          </div>
        </div>
      );
    return (
      <div className="space-y-1.5">
        {cdnFiles.map(file => (
          <AttachmentRow
            key={file.id}
            file={file}
            locale={locale}
            onDownload={handleDownloadCdnFile}
            onDelete={handleCdnDelete}
          />
        ))}
      </div>
    );
  };

  return (
    <div className="support-assets mx-auto w-full max-w-4xl space-y-3 p-4 sm:p-5">
      <AttachmentDropzone
        uploading={cdnUploading}
        dragOver={cdnDragOver}
        setDragOver={setCdnDragOver}
        onUpload={handleCdnUpload}
        locale={locale}
      />
      {renderFiles()}
    </div>
  );
}
