import React from 'react';
import clsx from 'clsx';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';

type ThemeMode = 'light' | 'dark';

export function ClockworkMetricStrip({
  theme,
  items,
}: {
  theme: ThemeMode;
  items: Array<{
    label: React.ReactNode;
    value: React.ReactNode;
    hint?: React.ReactNode;
    footnote?: React.ReactNode;
    tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info';
  }>;
}) {
  const workspace = getWorkspaceStyles(theme);
  const toneClass = (tone?: string) => {
    if (tone === 'success') return theme === 'dark' ? 'text-emerald-300' : 'text-emerald-700';
    if (tone === 'warning') return theme === 'dark' ? 'text-amber-300' : 'text-amber-700';
    if (tone === 'danger') return theme === 'dark' ? 'text-rose-300' : 'text-rose-700';
    if (tone === 'info') return theme === 'dark' ? 'text-blue-300' : 'text-blue-700';
    return workspace.textPrimary;
  };

  return (
    <dl className="clockwork-metrics enterprise-metric-grid">
      {items.map((item, index) => (
        <div key={index} className="clockwork-metric enterprise-metric">
          <dt className="enterprise-metric-label">{item.label}</dt>
          <dd className={clsx('enterprise-metric-value', toneClass(item.tone))}>{item.value}</dd>
          {item.hint ? <dd className="enterprise-metric-hint">{item.hint}</dd> : null}
          {item.footnote ? <dd className="enterprise-metric-hint cw-metric-footnote">{item.footnote}</dd> : null}
        </div>
      ))}
    </dl>
  );
}

export function InfoTile({ theme, label, value }: { theme: ThemeMode; label: string; value: React.ReactNode }) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <div className={clsx('rounded-md border px-3 py-2', workspace.surfaceMuted)}>
      <p className={clsx('text-[11px] font-medium', workspace.textSecondary)}>{label}</p>
      <p className={clsx('mt-0.5 text-sm font-semibold', workspace.textPrimary)}>{value}</p>
    </div>
  );
}

export function EmptyState({
  theme,
  title,
  description,
  compact = false,
  action,
}: {
  theme: ThemeMode;
  title: string;
  description: string;
  compact?: boolean;
  action?: React.ReactNode;
}) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <div className={clsx('px-4 text-center', compact ? 'py-6' : 'py-10')}>
      <p className={clsx('text-sm font-semibold', workspace.textPrimary)}>{title}</p>
      <p className={clsx('mt-1 text-xs', workspace.textSecondary)}>{description}</p>
      {action ? <div className="mt-3 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function FieldError({ message, id }: { message?: string; id?: string }) {
  return message ? (
    <span id={id} role="alert" className="clockwork-field-error">
      {message}
    </span>
  ) : null;
}
