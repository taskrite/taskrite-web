import React from 'react';
import clsx from 'clsx';
import { WorkspaceButton } from '@/components/ui/WorkspaceUI';
import { useI18n } from '@/context/LanguageContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { RunningTimerState, ThemeMode } from '../types';
import { formatElapsedTimer } from '../utils/dateTime';

export function RunningTimerBanner({
  theme,
  timer,
  now,
  onStop,
}: {
  theme: ThemeMode;
  timer: RunningTimerState;
  now: number;
  onStop: () => void;
}) {
  const workspace = getWorkspaceStyles(theme);
  const { t } = useI18n();
  const startedAt = new Date(timer.startedAt).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
  return (
    <section
      className={clsx(
        'rounded-md border px-3 py-2.5',
        theme === 'dark' ? 'border-emerald-500/20 bg-emerald-500/10' : 'border-emerald-200 bg-emerald-50',
      )}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className={clsx(
              'h-2 w-2 shrink-0 rounded-full animate-pulse',
              theme === 'dark' ? 'bg-emerald-300' : 'bg-emerald-600',
            )}
          />
          <div className="min-w-0">
            <p className={clsx('truncate text-xs font-semibold', workspace.textPrimary)}>
              {t('clockwork.ui.activeTimer')}
              {timer.title ? ` · ${timer.title}` : ''}
            </p>
            <p className={clsx('text-xs', workspace.textSecondary)}>
              {t('clockwork.ui.started')} {startedAt}
            </p>
          </div>
          <p className={clsx('font-mono text-lg font-semibold tabular-nums', workspace.textPrimary)}>
            {formatElapsedTimer(timer.startedAt, now)}
          </p>
        </div>
        <WorkspaceButton theme={theme} size="small" variant="danger" onClick={onStop}>
          {t('clockwork.ui.stopAndLog')}
        </WorkspaceButton>
      </div>
    </section>
  );
}
