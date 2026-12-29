import React from 'react';
import { translate } from '@/i18n';
import { useDialogFocus } from '@/hooks/useDialogFocus';

type Locale = Parameters<typeof translate>[0];

export interface ChatImageLightboxProps {
  lightboxUrl: string;
  lightboxName: string;
  locale: Locale;
  t: (key: string) => string;
  closeLightbox: () => void;
}

/** Full-size preview of an image shared in chat, with download and Escape/backdrop close. */
export function ChatImageLightbox({ lightboxUrl, lightboxName, locale, t, closeLightbox }: ChatImageLightboxProps) {
  const dialogRef = React.useRef<HTMLDivElement>(null);
  const titleId = React.useId();
  useDialogFocus(true, dialogRef, closeLightbox);
  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-5 backdrop-blur-md bg-slate-900/36 dark:bg-slate-950/82"
      onClick={event => {
        if (event.target === event.currentTarget) closeLightbox();
      }}
      role="presentation"
    >
      <div
        className="relative flex w-full max-w-5xl flex-col overflow-hidden rounded-md border shadow-sm border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950"
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <div className="flex items-center justify-between gap-4 border-b px-5 py-4 border-slate-200 bg-slate-50/92 dark:border-slate-800 dark:bg-slate-900/72">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-tr-text-tertiary">
              {translate(locale, 'ui.groupChatPage.imagePreview')}
            </p>
            <p id={titleId} className="mt-1 truncate text-sm font-semibold text-tr-text-primary">
              {lightboxName}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={lightboxUrl}
              download={lightboxName}
              className="inline-flex items-center gap-2 rounded-md border px-3.5 py-2 text-sm font-semibold transition border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-slate-600 dark:hover:bg-slate-700"
              onClick={e => e.stopPropagation()}
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                />
              </svg>
              {t('groupChat.download')}
            </a>
            <button
              type="button"
              onClick={closeLightbox}
              className="inline-flex h-10 w-10 items-center justify-center rounded-md border transition border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-700 dark:hover:text-white"
              aria-label={translate(locale, 'ui.groupChatPage.closePreview')}
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-center p-5 sm:p-6 bg-tr-surface-muted">
          <div className="flex max-h-[72vh] w-full items-center justify-center overflow-hidden rounded-md border p-3 border-tr-border bg-tr-surface">
            <img
              src={lightboxUrl}
              alt={lightboxName}
              className="max-h-[66vh] w-auto max-w-full rounded-md object-contain"
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-t px-5 py-3.5 border-slate-200 bg-white/95 dark:border-slate-800 dark:bg-slate-900/72">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-tr-text-secondary">{lightboxName}</p>
            <p className="mt-1 text-xs text-slate-500">
              {translate(locale, 'ui.groupChatPage.imageSharedConversation')}
            </p>
          </div>
          <div className="rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] bg-tr-surface-hover text-tr-text-tertiary">
            {lightboxName.split('.').pop()?.toUpperCase() || 'IMAGE'}
          </div>
        </div>
      </div>
    </div>
  );
}
