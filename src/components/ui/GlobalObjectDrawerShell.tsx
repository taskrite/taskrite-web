import React from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '@/context/LanguageContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { useDialogFocus } from '@/hooks/useDialogFocus';
import { DialogNotificationRegion } from '../feedback/NotificationSurface';

type ThemeMode = 'light' | 'dark';

type GlobalObjectDrawerShellProps = {
  theme: ThemeMode;
  open: boolean;
  onClose: () => void;
  eyebrow: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  badges?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  widthClassName?: string;
};

export default function GlobalObjectDrawerShell({
  theme,
  open,
  onClose,
  eyebrow,
  title,
  subtitle,
  badges,
  actions,
  children,
  widthClassName = 'max-w-3xl',
}: GlobalObjectDrawerShellProps) {
  const { t } = useI18n();
  const workspace = getWorkspaceStyles(theme);
  const closeButtonRef = React.useRef<HTMLButtonElement | null>(null);
  const dialogRef = React.useRef<HTMLElement | null>(null);
  useDialogFocus(open, dialogRef, onClose);

  React.useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[10020] flex justify-end bg-slate-950/35 backdrop-blur-sm"
      onClick={event => {
        if (event.target === event.currentTarget) onClose();
      }}
      role="presentation"
    >
      <aside
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="global-object-drawer-title"
        className={`flex h-full w-full ${widthClassName} flex-col overflow-hidden border-l shadow-lg ${workspace.drawer}`}
      >
        <header className={`shrink-0 border-b ${workspace.border}`}>
          <div className="flex items-start justify-between gap-3 px-5 py-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className={`text-[11px] font-semibold uppercase tracking-[0.16em] ${workspace.textMuted}`}>
                  {eyebrow}
                </p>
                {badges ? <div className="flex flex-wrap items-center gap-2">{badges}</div> : null}
              </div>
              <h2
                id="global-object-drawer-title"
                className={`mt-1 truncate text-lg font-semibold ${workspace.textPrimary}`}
              >
                {title}
              </h2>
              {subtitle ? <div className={`mt-1 text-xs ${workspace.textSecondary}`}>{subtitle}</div> : null}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {actions}
              <button
                ref={closeButtonRef}
                type="button"
                onClick={onClose}
                className={`rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-slate-100`}
                aria-label={t('common.close')}
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          <div
            className={`flex items-center gap-2 border-t px-5 py-2 text-[11px] ${workspace.border} ${workspace.textMuted}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full bg-blue-600 dark:bg-blue-400`} />
            <span>{t('objectDrawer.contextTitle')}</span>
            <span className="hidden sm:inline">{'·'}</span>
            <span className="hidden sm:inline">{t('objectDrawer.contextDescription')}</span>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">{children}</div>
        <DialogNotificationRegion />
      </aside>
    </div>,
    document.body,
  );
}
