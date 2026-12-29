import React from 'react';
import clsx from 'clsx';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { useUserManagementText } from '../hooks/useUserManagementText';

export function UserManagementHeader({
  matchCount,
  activeCount,
  pendingCount,
  onCreate,
}: {
  matchCount: number;
  activeCount: number;
  pendingCount: number;
  onCreate: () => void;
}) {
  const { theme } = useTheme();
  const label = useUserManagementText();
  const workspace = getWorkspaceStyles(theme);
  const counters = [
    { key: 'visibleUsers', count: matchCount },
    { key: 'activeUsers', count: activeCount },
    { key: 'pendingVerification', count: pendingCount },
  ];
  return (
    <div
      className={clsx(
        'mb-4 overflow-hidden rounded-xl border p-3.5 md:px-4 md:py-4',
        theme === 'dark' ? 'border-slate-800 bg-slate-950' : 'border-slate-200 bg-white',
      )}
    >
      <div className="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span
              className={clsx(
                'inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.18em]',
                theme === 'dark'
                  ? 'border-slate-800 bg-slate-950/70 text-slate-400'
                  : 'border-slate-200 bg-white/92 text-slate-500',
              )}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="h-3.5 w-3.5"
              >
                <path d="M12 3l8 4v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7l8-4Z" />
                <path d="M9.5 12.5 11 14l3.5-4" />
              </svg>
              <span>{label('systemWorkspace')}</span>
            </span>
            <span
              className={clsx(
                'inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold',
                theme === 'dark'
                  ? 'bg-slate-800/90 text-slate-300 ring-1 ring-white/5'
                  : 'bg-white text-slate-600 ring-1 ring-slate-200',
              )}
            >
              {label('centralDirectory')}
            </span>
          </div>

          <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
            <h1 className={clsx('text-[20px] font-semibold tracking-tight sm:text-[24px]', workspace.textPrimary)}>
              {label('userManagement')}
            </h1>
          </div>

          <p className={clsx('mt-1 text-sm', workspace.textSecondary)}>{label('listSystemUsersIndependently')}</p>

          <div className="mt-2.5 flex flex-wrap items-center gap-2.5 text-[11px]">
            {counters.map(({ key, count }, index) => (
              <React.Fragment key={key}>
                {index > 0 && <span className={theme === 'dark' ? 'text-slate-700' : 'text-slate-300'}>•</span>}
                <span className="text-slate-500">
                  {label(key)}:{' '}
                  <span className={clsx('font-semibold', theme === 'dark' ? 'text-slate-300' : 'text-slate-700')}>
                    {count}
                  </span>
                </span>
              </React.Fragment>
            ))}
          </div>
        </div>

        <div
          className={clsx(
            'flex w-full flex-col gap-2 rounded-xl border p-2 xl:w-auto xl:min-w-[252px] xl:max-w-[252px]',
            theme === 'dark' ? 'border-slate-800 bg-slate-950/45' : 'border-slate-200 bg-white/92',
          )}
        >
          <div
            className={clsx(
              'px-1 text-[11px] font-semibold uppercase tracking-[0.18em]',
              theme === 'dark' ? 'text-slate-500' : 'text-slate-400',
            )}
          >
            {label('viewActions')}
          </div>
          <button
            type="button"
            onClick={onCreate}
            className={clsx(
              'inline-flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors',
              'border-blue-600 tr-button-primary bg-blue-600 text-white hover:bg-blue-700',
            )}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M12 5v14M5 12h14" />
            </svg>
            {label('newUser')}
          </button>
        </div>
      </div>
    </div>
  );
}
