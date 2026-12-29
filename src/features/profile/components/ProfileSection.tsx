import React from 'react';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';

export type ThemeMode = 'light' | 'dark';

export function Section({
  theme,
  title,
  subtitle,
  action,
  children,
}: {
  theme: ThemeMode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <section className={`rounded-xl border ${workspace.surface}`}>
      <div
        className={`profile-section-heading flex flex-wrap items-start justify-between gap-3 border-b px-4 py-3 ${workspace.border}`}
      >
        <div>
          <h3 className={`text-base font-semibold ${workspace.textPrimary}`}>{title}</h3>
          {subtitle ? <p className={`mt-1 text-sm ${workspace.textSecondary}`}>{subtitle}</p> : null}
        </div>
        {action ? <div className="min-w-0">{action}</div> : null}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

export function InfoList({ theme, items }: { theme: ThemeMode; items: Array<[React.ReactNode, React.ReactNode]> }) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <dl className="divide-y divide-slate-200 dark:divide-slate-800">
      {items.map(([label, value], index) => (
        <div key={index} className="grid gap-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-[150px_minmax(0,1fr)]">
          <dt className={`text-sm ${workspace.textMuted}`}>{label}</dt>
          <dd className={`break-words text-sm font-medium ${workspace.textPrimary}`}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function smallButton(theme: ThemeMode) {
  const workspace = getWorkspaceStyles(theme);
  return `inline-flex h-8 items-center justify-center gap-2 rounded-md border px-3 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${workspace.buttonSecondary}`;
}
