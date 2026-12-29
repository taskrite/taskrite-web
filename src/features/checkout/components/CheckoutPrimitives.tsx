import React from 'react';
import clsx from 'clsx';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { ThemeMode } from '../utils/checkoutStyles';

export function SectionTitle({ theme, title, description }: { theme: ThemeMode; title: string; description: string }) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <div>
      <h2 className={clsx('text-lg font-semibold', workspace.textPrimary)}>{title}</h2>
      <p className={clsx('mt-1 text-sm leading-6', workspace.textSecondary)}>{description}</p>
    </div>
  );
}

export function EmptyPanel({
  theme,
  icon,
  title,
  description,
  action,
}: {
  theme: ThemeMode;
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <div className="p-8 text-center">
      <div
        className={clsx(
          'mx-auto flex h-11 w-11 items-center justify-center rounded-lg border',
          workspace.border,
          theme === 'dark' ? 'bg-slate-950/35 text-slate-300' : 'bg-slate-50 text-slate-600',
        )}
      >
        {icon}
      </div>
      <h2 className={clsx('mt-4 text-base font-semibold', workspace.textPrimary)}>{title}</h2>
      <p className={clsx('mx-auto mt-2 max-w-lg text-sm leading-6', workspace.textSecondary)}>{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function InlineAlert({
  theme,
  message,
  tone = 'danger',
}: {
  theme: ThemeMode;
  message: string;
  tone?: 'danger' | 'warning';
}) {
  return (
    <div
      className={clsx(
        'mb-4 rounded-lg border px-4 py-3 text-sm',
        tone === 'warning'
          ? theme === 'dark'
            ? 'border-amber-500/25 bg-amber-500/10 text-amber-200'
            : 'border-amber-200 bg-amber-50 text-amber-800'
          : theme === 'dark'
            ? 'border-rose-500/25 bg-rose-500/10 text-rose-200'
            : 'border-rose-200 bg-rose-50 text-rose-700',
      )}
    >
      {message}
    </div>
  );
}
