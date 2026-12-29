import { translate } from '@/i18n';
import DownloadRounded from '@/components/icons/material/DownloadRounded';
import React from 'react';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { useDialogFocus } from '@/hooks/useDialogFocus';
import type { CdnFile } from '../../types';

type CdnFilePreviewModalProps = {
  file: CdnFile;
  fileUrl: string | null;
  loadingIds: number[];
  locale: string;
  theme: string | boolean;
  t: (key: string) => string;
  onClose: () => void;
  onDownload: (fileId: number, fileName: string) => void;
};

const CdnFilePreviewModal: React.FC<CdnFilePreviewModalProps> = ({
  file,
  fileUrl,
  loadingIds,
  locale,
  theme,
  t,
  onClose,
  onDownload,
}) => {
  const isDark = theme === 'dark' || theme === true;
  const workspace = getWorkspaceStyles(isDark);
  // Escape closes, focus stays inside while open and returns to the opener afterwards.
  const dialogRef = React.useRef<HTMLDivElement>(null);
  const titleId = React.useId();
  useDialogFocus(true, dialogRef, onClose);

  return (
    <div
      role="presentation"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/72 p-5 backdrop-blur-md"
      onClick={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`w-full max-w-5xl rounded-xl border p-4 md:p-5 ${workspace.modal}`}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className={`text-[11px] font-semibold uppercase tracking-[0.18em] ${workspace.textSecondary}`}>
              {file.mimeType === 'application/pdf'
                ? translate(locale, 'ui.cdnFilePreviewModal.pdfPreview')
                : translate(locale, 'ui.cdnFilePreviewModal.imagePreview')}
            </p>
            <h3 id={titleId} className={`mt-1 truncate text-base font-semibold ${workspace.textPrimary}`}>
              {file.originalName}
            </h3>
            <p className={`mt-1 text-xs ${workspace.textSecondary}`}>
              {file.uploadDate}
              {file.uploaderName ? ` • ${file.uploaderName}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => onDownload(file.id, file.originalName)}
              className={`rounded-xl px-3 py-2 text-xs font-semibold transition border border-slate-200/80 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700/70 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700`}
            >
              <DownloadRounded fontSize="inherit" aria-hidden className="mr-1 align-[-2px]" />
              {t('taskManagement.downloadBtn')}
            </button>
            <button
              onClick={onClose}
              className={`h-10 w-10 rounded-lg text-lg transition ${'border border-slate-200/80 bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-700 dark:border-0'}`}
              aria-label={translate(locale, 'ui.cdnFilePreviewModal.closePreview')}
            >
              ×
            </button>
          </div>
        </div>

        <div
          className={`overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50/90 dark:border-slate-700/60 dark:bg-slate-950/75`}
        >
          <div className="flex max-h-[75vh] items-center justify-center overflow-auto p-3 md:p-5">
            {fileUrl ? (
              file.mimeType === 'application/pdf' ? (
                <iframe
                  src={fileUrl}
                  title={file.originalName}
                  className={`h-[70vh] w-full rounded-lg bg-white dark:bg-slate-950`}
                />
              ) : (
                <img
                  src={fileUrl}
                  alt={file.originalName}
                  className="h-auto max-h-[68vh] w-auto max-w-full rounded-lg object-contain"
                />
              )
            ) : (
              <div
                className={`flex min-h-[280px] w-full items-center justify-center rounded-lg bg-white/80 text-slate-500 dark:bg-slate-900/70 dark:text-slate-400`}
              >
                <div className="text-center">
                  <div className="mx-auto mb-3 h-10 w-10 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent" />
                  <p className="text-sm font-medium">
                    {loadingIds.includes(file.id)
                      ? translate(locale, 'ui.cdnFilePreviewModal.loadingPreview')
                      : translate(locale, 'ui.cdnFilePreviewModal.preparingPreview')}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CdnFilePreviewModal;
