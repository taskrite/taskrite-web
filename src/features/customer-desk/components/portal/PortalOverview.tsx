import React from 'react';
import clsx from 'clsx';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { Theme } from '../../types';
import type { countTickets } from '../../utils/portalTickets';
import { portalText } from '../../utils/deskModel';

/** Welcome line and the number of open, waiting and resolved requests. */
export function PortalOverview({
  theme,
  locale,
  contactName,
  counts,
  hiddenOnMobile,
}: {
  theme: Theme;
  locale: string;
  contactName: string;
  counts: ReturnType<typeof countTickets>;
  hiddenOnMobile: boolean;
}) {
  const workspace = getWorkspaceStyles(theme);
  const t = (key: string, params?: Record<string, string | number>) => portalText(locale, key, params);
  return (
    <section
      className={clsx(
        'mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between',
        hiddenOnMobile && 'hidden lg:flex',
      )}
    >
      <div>
        <h1 className={clsx('text-xl font-semibold tracking-tight sm:text-2xl', workspace.textPrimary)}>
          {t('welcome', { name: contactName })}
        </h1>
        <p className={clsx('mt-1 max-w-xl text-sm', workspace.textSecondary)}>{t('welcomeHint')}</p>
      </div>
      <dl className="grid grid-cols-3 gap-2 sm:w-auto">
        {[
          [t('statOpen'), counts.open, ''],
          [t('statWaiting'), counts.waiting, counts.waiting ? 'text-blue-600 dark:text-blue-300' : ''],
          [t('statResolved'), counts.resolved, ''],
        ].map(([label, value, tone]) => (
          <div key={String(label)} className={clsx('rounded-xl border px-3.5 py-2.5', workspace.surface)}>
            <dt className={clsx('text-[11px] leading-4', workspace.textMuted)}>{label}</dt>
            <dd className={clsx('mt-0.5 text-lg font-semibold tabular-nums', tone || workspace.textPrimary)}>
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
