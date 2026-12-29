import React from 'react';
import clsx from 'clsx';
import { useDialogFocus } from '@/hooks/useDialogFocus';
import { translate, translateFor } from '@/i18n';

const SEARCH_PATH = 'M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z';

function StrokeIcon({ path, ...props }: { path: string } & React.SVGProps<SVGSVGElement>) {
  return (
    <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" {...props}>
      <path strokeLinecap="round" strokeLinejoin="round" d={path} />
    </svg>
  );
}

type Props = {
  isDark: boolean;
  locale: string;
  title: string;
  /** SVG path of the icon beside the title. */
  iconPath: string;
  search: string;
  searchPlaceholder: string;
  onSearchChange: (value: string) => void;
  onClose: () => void;
  children: React.ReactNode;
};

/** The dialog around a searchable list of records that can be shared in the conversation. */
export function SharePickerDialog({
  isDark,
  locale,
  title,
  iconPath,
  search,
  searchPlaceholder,
  onSearchChange,
  onClose,
  children,
}: Props) {
  const dialogRef = React.useRef<HTMLDivElement>(null);
  const dialogTitleId = React.useId();
  useDialogFocus(true, dialogRef, onClose);
  const iconColors = isDark ? { title: '#6366f1', search: '#64748b' } : { title: '#4f46e5', search: '#94a3b8' };
  return (
    <div
      className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
      role="presentation"
      onClick={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={dialogTitleId}
        tabIndex={-1}
        className="w-full max-w-2xl rounded-md shadow-lg overflow-hidden max-h-[82vh] flex flex-col border bg-white border-slate-200 dark:bg-slate-950 dark:border-slate-800"
      >
        <div className="px-6 py-5 border-b flex items-center justify-between flex-shrink-0 border-slate-200 bg-white/88 dark:border-slate-800 dark:bg-slate-950/82">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-tr-text-tertiary">
              {translate(locale, 'ui.sharePickerModals.contentSharing')}
            </p>
            <div className="mt-1 flex items-center gap-2">
              <StrokeIcon path={iconPath} className="w-4 h-4" strokeWidth="2" style={{ color: iconColors.title }} />
              <h2 id={dialogTitleId} className="text-sm font-bold text-tr-text-primary">
                {title}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={translateFor(locale.startsWith('tr'), 'ui.sharePickerModals.close')}
            className="p-1.5 rounded-md transition hover:bg-tr-surface-hover text-tr-text-tertiary"
          >
            <StrokeIcon path="M6 18L18 6M6 6l12 12" aria-hidden="true" className="w-4 h-4" strokeWidth="2" />
          </button>
        </div>
        <div className="px-5 pt-4 pb-3 flex-shrink-0">
          <div className="rounded-md border p-3 border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950/40">
            <div className="relative">
              <StrokeIcon
                path={SEARCH_PATH}
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                strokeWidth="1.8"
                style={{ color: iconColors.search }}
              />
              <input
                autoFocus
                className="w-full rounded-md border py-2.5 pl-9 pr-3 text-sm focus:outline-none focus:ring-1 transition bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 focus:ring-blue-400 dark:bg-slate-900 dark:border-slate-700 dark:text-white dark:placeholder-slate-500 dark:focus:ring-blue-500"
                type="text"
                value={search}
                onChange={event => onSearchChange(event.target.value)}
                placeholder={searchPlaceholder}
              />
            </div>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-3">
          <div className="space-y-2.5">{children}</div>
        </div>
      </div>
    </div>
  );
}

const OPTION_TONES = {
  blue: {
    card: 'hover:border-blue-200 dark:hover:border-blue-500/30',
    icon: 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-300',
  },
  emerald: {
    card: 'hover:border-emerald-200 dark:hover:border-emerald-500/30',
    icon: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300',
  },
};

/** One record in the list; choosing it shares it. */
export function SharePickerOption({
  tone,
  iconPath,
  kindLabel,
  title,
  badge,
  description,
  onSelect,
  children,
}: {
  tone: keyof typeof OPTION_TONES;
  iconPath: string;
  kindLabel: string;
  title: string;
  badge: React.ReactNode;
  description?: string;
  onSelect: () => void;
  /** The details in the box under the title. */
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onSelect}
      className={clsx(
        'w-full rounded-md border p-4 transition-all text-left bg-white/80 border-slate-200 hover:bg-white dark:bg-slate-950/42 dark:border-slate-800 dark:hover:bg-slate-900/80',
        OPTION_TONES[tone].card,
      )}
    >
      <div className="flex items-start gap-3">
        <div
          className={clsx(
            'flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-md border',
            OPTION_TONES[tone].icon,
          )}
        >
          <StrokeIcon path={iconPath} className="h-5 w-5" strokeWidth="1.8" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-tr-text-tertiary">
                {kindLabel}
              </p>
              <h3 className="truncate text-sm font-semibold text-tr-text-primary">{title}</h3>
            </div>
            {badge}
          </div>
          {description && <p className="mt-2 line-clamp-1 text-xs text-slate-600 dark:text-slate-400">{description}</p>}
          <div className="mt-3 rounded-md border px-3 py-2.5 border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/80">
            <div className="flex flex-wrap items-center gap-2 text-xs">{children}</div>
          </div>
        </div>
      </div>
    </button>
  );
}

export function OptionDetail({ children }: { children: React.ReactNode }) {
  return <span className="font-medium text-slate-600 dark:text-slate-400">{children}</span>;
}
