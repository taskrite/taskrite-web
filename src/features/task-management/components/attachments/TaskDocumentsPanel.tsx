import { translate, translateFor } from '@/i18n';
import React from 'react';
import { UPLOAD_ACCEPT } from '@/lib/files/uploadTypes';
import type { CdnFile } from '../../types';

type TaskDocumentsPanelProps = {
  selectedTaskId: number;
  cdnFiles: CdnFile[];
  maxUploadFileMb?: number | null;
  loadingCdnFiles: boolean;
  cdnUploading: boolean;
  cdnDragOver: boolean;
  cdnImageObjectUrls: Record<number, string>;
  imageCdnFileCount: number;
  totalCdnFileSizeLabel: string;
  latestCdnFile: CdnFile | null;
  locale: string;
  theme: string | boolean;
  t: (key: string) => string;
  onDragOverChange: (isDragOver: boolean) => void;
  onUpload: (file: File) => void;
  onPreview: (file: CdnFile) => void;
  onDownload: (fileId: number, fileName: string) => void;
  onDelete: (fileId: number) => void;
};

const isDarkTheme = (theme: string | boolean) => theme === 'dark' || theme === true;

const getFileMeta = (file: CdnFile) => {
  const isImage = file.mimeType.startsWith('image/');
  const isPdf = file.mimeType === 'application/pdf';
  const isWord = file.mimeType.includes('wordprocessingml');
  const isExcel = file.mimeType.includes('spreadsheetml');
  const isText = file.mimeType === 'text/plain';

  return {
    isImage,
    isPdf,
    icon: isImage ? 'IMG' : isPdf ? 'PDF' : isWord ? 'DOC' : isExcel ? 'XLS' : isText ? 'TXT' : 'FILE',
    typeLabel: isImage ? 'Image' : isPdf ? 'PDF' : isWord ? 'DOCX' : isExcel ? 'XLSX' : isText ? 'TXT' : 'File',
    sizeLabel:
      file.fileSize > 1024 * 1024
        ? `${(file.fileSize / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(file.fileSize / 1024))} KB`,
  };
};

const TaskDocumentsPanel: React.FC<TaskDocumentsPanelProps> = ({
  selectedTaskId,
  cdnFiles,
  maxUploadFileMb,
  loadingCdnFiles,
  cdnUploading,
  cdnDragOver,
  cdnImageObjectUrls,
  imageCdnFileCount,
  totalCdnFileSizeLabel,
  latestCdnFile,
  locale,
  theme,
  t,
  onDragOverChange,
  onUpload,
  onPreview,
  onDownload,
  onDelete,
}) => {
  const isDark = isDarkTheme(theme);

  return (
    <div className="flex min-h-0 flex-col gap-3 p-4 sm:p-5">
      {cdnFiles.length > 0 && (
        <div className="grid flex-shrink-0 gap-2 md:grid-cols-3">
          <DocumentMetricCard
            label={translate(locale, 'ui.taskDocumentsPanel.totalDocuments')}
            value={String(cdnFiles.length)}
            caption={`${imageCdnFileCount} ${translate(locale, 'ui.taskDocumentsPanel.images')}`}
          />
          <DocumentMetricCard
            label={translate(locale, 'ui.taskDocumentsPanel.totalSize')}
            value={totalCdnFileSizeLabel}
            caption={translate(locale, 'ui.taskDocumentsPanel.taskArchive')}
          />
          <DocumentMetricCard
            label={translate(locale, 'ui.taskDocumentsPanel.latestUpload')}
            value={latestCdnFile?.originalName || translate(locale, 'ui.taskDocumentsPanel.noDocument')}
            caption={latestCdnFile ? latestCdnFile.uploadDate : translate(locale, 'ui.taskDocumentsPanel.noUploadsYet')}
          />
        </div>
      )}

      <div
        onDragOver={event => {
          event.preventDefault();
          onDragOverChange(true);
        }}
        onDragLeave={() => onDragOverChange(false)}
        onDrop={event => {
          event.preventDefault();
          onDragOverChange(false);
          const file = event.dataTransfer.files?.[0];
          if (file && !cdnUploading) onUpload(file);
        }}
        className={`flex-shrink-0 rounded-md border border-dashed px-3 py-2.5 transition ${
          cdnDragOver
            ? 'border-blue-400 bg-blue-50/80 dark:border-blue-500 dark:bg-blue-900/20'
            : 'border-slate-300 bg-white hover:border-slate-400 hover:bg-slate-50 dark:border-slate-600/50 dark:bg-slate-800/20 dark:hover:border-slate-500 dark:hover:bg-slate-800/40'
        }`}
      >
        <input
          type="file"
          id={`cdn-file-${selectedTaskId}`}
          onChange={event => {
            if (event.target.files?.[0]) onUpload(event.target.files[0]);
            event.target.value = '';
          }}
          className="hidden"
          accept={UPLOAD_ACCEPT}
          disabled={cdnUploading}
        />
        <button
          type="button"
          disabled={cdnUploading}
          onClick={() => document.getElementById(`cdn-file-${selectedTaskId}`)?.click()}
          className={`block w-full cursor-pointer text-left ${cdnUploading ? 'pointer-events-none' : ''}`}
        >
          <div className={`flex items-center gap-3 text-left text-tr-text-secondary`}>
            {cdnUploading ? (
              <>
                <div className="h-8 w-8 flex-shrink-0 animate-spin rounded-full border-4 border-blue-500 border-t-transparent" />
                <p className="text-sm font-bold">{t('taskManagement.uploading')}</p>
              </>
            ) : (
              <>
                <div
                  className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-md bg-slate-100 dark:bg-slate-700/60`}
                >
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M12 16V4m0 0 4 4m-4-4-4 4M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"
                    />
                  </svg>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">
                    {translate(locale, 'ui.taskDocumentsPanel.uploadDragDocumentsHere')}
                  </p>
                  <p className="mt-0.5 truncate text-xs opacity-70">{t('taskManagement.uploadDocsHint')}</p>
                </div>
                <div
                  className={`hidden flex-shrink-0 flex-wrap items-center justify-end gap-x-3 gap-y-1 text-[11px] sm:flex text-slate-500`}
                >
                  <span>{translate(locale, 'ui.taskDocumentsPanel.max10Mb')}</span>
                  <span>PNG</span>
                  <span>PDF</span>
                  <span>DOCX</span>
                  <span>XLSX</span>
                </div>
              </>
            )}
          </div>
        </button>
        {typeof maxUploadFileMb === 'number' && (
          <p className="mt-2 text-xs opacity-70">
            {translateFor(locale.startsWith('tr'), 'ui.taskDocumentsPanel.maximumPerFile')}: {maxUploadFileMb} MB
          </p>
        )}
      </div>

      {cdnFiles.length > 0 && (
        <div className="flex flex-shrink-0 items-center justify-between px-1">
          <p className={`text-xs font-bold uppercase tracking-wider text-tr-text-tertiary`}>
            {cdnFiles.length} {t('taskManagement.documentsTab')}
          </p>
          <p className={`text-[11px] text-slate-500`}>{translate(locale, 'ui.taskDocumentsPanel.documentHub')}</p>
        </div>
      )}

      <div className="pr-1">
        {loadingCdnFiles ? (
          <div className={`py-8 text-center text-tr-text-tertiary`}>
            <div className="mx-auto mb-3 h-6 w-6 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
            <p className="text-sm font-bold">{t('taskManagement.loadingDocs')}</p>
          </div>
        ) : cdnFiles.length === 0 ? (
          <div
            className={`rounded-md border px-4 py-5 text-sm border-slate-200 bg-white text-slate-500 dark:border-slate-800 dark:bg-slate-900/25 dark:text-slate-500`}
          >
            <div className={`mb-2 flex h-8 w-8 items-center justify-center rounded-md bg-tr-surface-hover`}>
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M3 7.5A2.5 2.5 0 0 1 5.5 5h4l2 2h7A2.5 2.5 0 0 1 21 9.5v7A2.5 2.5 0 0 1 18.5 19h-13A2.5 2.5 0 0 1 3 16.5v-9Z"
                />
              </svg>
            </div>
            <p className={`font-semibold text-tr-text-secondary`}>
              {translateFor(locale.startsWith('tr'), 'ui.taskDocumentsPanel.noDocumentsAttached')}
            </p>
            <p className="mt-1 text-xs opacity-75">{t('taskManagement.noDocsYetHint')}</p>
          </div>
        ) : (
          <div
            className={`overflow-hidden rounded-md border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/20`}
          >
            {cdnFiles.map(file => (
              <DocumentListItem
                key={file.id}
                file={file}
                imageObjectUrl={cdnImageObjectUrls[file.id]}
                locale={locale}
                isDark={isDark}
                t={t}
                onPreview={onPreview}
                onDownload={onDownload}
                onDelete={onDelete}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

type DocumentMetricCardProps = {
  label: string;
  value: string;
  caption: string;
};

const DocumentMetricCard: React.FC<DocumentMetricCardProps> = ({ label, value, caption }) => (
  <div
    className={`rounded-lg border px-3 py-2.5 border-slate-200 bg-white dark:border-slate-700/60 dark:bg-slate-800/40`}
  >
    <p className={`truncate text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500`}>{label}</p>
    <p className={`mt-1 truncate text-sm font-semibold text-tr-text-primary`}>{value}</p>
    <p className={`mt-0.5 truncate text-[11px] text-slate-500`}>{caption}</p>
  </div>
);

type DocumentListItemProps = {
  file: CdnFile;
  imageObjectUrl?: string;
  locale: string;
  isDark: boolean;
  t: (key: string) => string;
  onPreview: (file: CdnFile) => void;
  onDownload: (fileId: number, fileName: string) => void;
  onDelete: (fileId: number) => void;
};

const DocumentListItem: React.FC<DocumentListItemProps> = ({
  file,
  imageObjectUrl,
  locale,
  t,
  onPreview,
  onDownload,
  onDelete,
}) => {
  const fileMeta = getFileMeta(file);

  return (
    <div
      className={`flex flex-wrap items-center gap-3 border-b p-3 transition last:border-b-0 border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/55`}
    >
      <div
        className={`flex h-10 w-10 flex-shrink-0 items-center justify-center overflow-hidden rounded-lg text-[11px] font-bold bg-slate-100 text-slate-600 dark:bg-slate-700/70 dark:text-slate-200`}
      >
        {fileMeta.isImage && imageObjectUrl ? (
          <img src={imageObjectUrl} alt={file.originalName} className="h-full w-full object-cover" />
        ) : (
          <span>{fileMeta.icon}</span>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-2">
          <p className={`truncate text-sm font-semibold text-tr-text-primary`}>{file.originalName}</p>
          <span
            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.12em] ring-1 bg-white text-slate-600 ring-slate-200 dark:bg-slate-700/80 dark:text-slate-300 dark:ring-white/5`}
          >
            {fileMeta.typeLabel}
          </span>
        </div>
        <div className={`mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500`}>
          <span>{fileMeta.sizeLabel}</span>
          <span>{file.uploadDate}</span>
          {file.uploaderName && <span>{file.uploaderName}</span>}
        </div>
      </div>

      <div className="flex max-w-full flex-wrap items-center gap-2">
        {(fileMeta.isImage || fileMeta.isPdf) && (
          <button
            onClick={() => onPreview(file)}
            className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition border border-indigo-200/80 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:border-indigo-400/15 dark:bg-indigo-500/12 dark:text-indigo-300 dark:hover:bg-blue-500/18`}
          >
            {translate(locale, 'ui.taskDocumentsPanel.preview')}
          </button>
        )}
        <button
          onClick={() => onDownload(file.id, file.originalName)}
          className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:bg-slate-700/60 dark:text-slate-200 dark:hover:bg-slate-600 dark:border-0'}`}
        >
          {t('taskManagement.downloadBtn')}
        </button>
        <button
          onClick={() => onDelete(file.id)}
          className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${'border border-red-200/80 bg-red-50/80 text-red-700 hover:bg-red-100 dark:bg-red-950/20 dark:text-red-400 dark:hover:bg-red-900/35 dark:border-0'}`}
        >
          {t('taskManagement.delete')}
        </button>
      </div>
    </div>
  );
};

export default TaskDocumentsPanel;
