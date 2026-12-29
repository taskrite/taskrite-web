import type React from 'react';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';

// Department pages use a tighter card style than the similar blocks of product management.

export function InfoTile({ theme, label, value }: { theme: 'light' | 'dark'; label: string; value: string }) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <div className={`admin-info-field rounded-md border p-4 ${workspace.surfaceSoft}`}>
      <div className={`text-[11px] font-semibold uppercase tracking-[0.16em] ${workspace.textMuted}`}>{label}</div>
      <div className={`mt-2 text-sm font-semibold ${workspace.textPrimary}`}>{value || '-'}</div>
    </div>
  );
}

export function FormField({
  label,
  theme,
  children,
}: {
  label: string;
  theme: 'light' | 'dark';
  children: React.ReactNode;
}) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <label className="block">
      <div className={`mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] ${workspace.textMuted}`}>{label}</div>
      {children}
    </label>
  );
}

export function EmptyStateCard({
  theme,
  title,
  description,
  actionLabel,
  onAction,
}: {
  theme: 'light' | 'dark';
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <div className={`rounded-md border border-dashed p-6 text-center ${workspace.border}`}>
      <div className={`text-sm font-semibold ${workspace.textPrimary}`}>{title}</div>
      <div className={`mt-2 text-sm leading-6 ${workspace.textSecondary}`}>{description}</div>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="tr-button-primary mt-4 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

export function OperationalNote({ theme, title, body }: { theme: 'light' | 'dark'; title: string; body: string }) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <div className={`rounded-md border border-dashed p-4 ${workspace.border}`}>
      <div className={`text-sm font-semibold ${workspace.textPrimary}`}>{title}</div>
      <div className={`mt-1 text-sm leading-6 ${workspace.textSecondary}`}>{body}</div>
    </div>
  );
}
