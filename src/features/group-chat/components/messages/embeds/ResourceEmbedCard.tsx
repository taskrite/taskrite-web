import type React from 'react';
import clsx from 'clsx';
import { PriorityBars } from '@/components/ui/PriorityBars';

type EmbedTone = 'indigo' | 'emerald';

const TONE_CLASSES: Record<EmbedTone, { shell: string; icon: string; action: string }> = {
  indigo: {
    shell:
      'border-blue-100 bg-white hover:border-blue-200 hover:bg-blue-50/35 dark:border-slate-800 dark:bg-slate-950/80 dark:hover:border-blue-500/35 dark:hover:bg-slate-950',
    icon: 'border-blue-100 bg-blue-50 text-blue-700 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-300',
    action: 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-200',
  },
  emerald: {
    shell:
      'border-blue-100 bg-white hover:border-emerald-200 hover:bg-emerald-50/25 dark:border-slate-800 dark:bg-slate-950/80 dark:hover:border-emerald-500/35 dark:hover:bg-slate-950',
    icon: 'border-emerald-100 bg-emerald-50 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300',
    action: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-200',
  },
};

export function EmbedMetaText({ children }: { children: React.ReactNode }) {
  return <span className="min-w-0 truncate text-[11px] leading-4 text-tr-text-tertiary">{children}</span>;
}

export function EmbedPriority({ priority, label }: { priority: string; label: string }) {
  return (
    <span className="tr-priority shrink-0 text-[11px]" data-priority={priority}>
      <PriorityBars priority={priority} size={12} />
      {label}
    </span>
  );
}

/** The shared layout of a task or support request card inside a message; the whole card opens the record. */
export function ResourceEmbedCard({
  tone,
  iconPath,
  title,
  openLabel,
  badge,
  meta,
  footer,
  onOpen,
}: {
  tone: EmbedTone;
  iconPath: string;
  title: string;
  openLabel: string;
  badge: React.ReactNode;
  meta: React.ReactNode;
  footer: React.ReactNode;
  onOpen: () => void;
}) {
  const classes = TONE_CLASSES[tone];
  return (
    <button
      type="button"
      onClick={onOpen}
      className={clsx(
        'chat-share-card my-0.5 box-border w-full max-w-[24rem] overflow-hidden rounded-xl border p-3 text-left transition-colors',
        classes.shell,
      )}
      aria-label={`${openLabel} ${title}`}
    >
      <div className="flex min-w-0 items-start gap-2.5">
        <div className={clsx('flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg border', classes.icon)}>
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
            <path strokeLinecap="round" strokeLinejoin="round" d={iconPath} />
          </svg>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-start justify-between gap-2">
            <h4 className="min-w-0 flex-1 break-words text-[13px] font-semibold leading-5 [overflow-wrap:anywhere] text-tr-text-primary">
              {title}
            </h4>
            {badge}
          </div>
          <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">{meta}</div>
        </div>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        {footer}
        <span
          className={clsx(
            'inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition',
            classes.action,
          )}
        >
          {openLabel}
        </span>
      </div>
    </button>
  );
}
