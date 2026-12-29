import React from 'react';
import clsx from 'clsx';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';

type ThemeMode = 'light' | 'dark';

type WorkspaceButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'quiet';

export function WorkspaceButton({
  theme,
  variant = 'secondary',
  size = 'default',
  icon,
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  theme: ThemeMode;
  variant?: WorkspaceButtonVariant;
  size?: 'small' | 'default' | 'large';
  icon?: React.ReactNode;
}) {
  const workspace = getWorkspaceStyles(theme);
  const sizes = {
    small: 'h-7 px-2.5 text-xs',
    default: 'h-8 px-3 text-xs',
    large: 'h-9 px-3.5 text-sm',
  };
  const variants: Record<WorkspaceButtonVariant, string> = {
    primary: 'border-blue-600 bg-blue-600 text-white hover:bg-blue-500',
    secondary: workspace.buttonSecondary,
    ghost: clsx('border-transparent', workspace.buttonGhost),
    danger:
      theme === 'dark'
        ? 'border-rose-500/25 text-rose-300 hover:bg-rose-500/10'
        : 'border-rose-200 text-rose-600 hover:bg-rose-50',
    quiet:
      'border-transparent text-[var(--tr-text-secondary)] hover:bg-[var(--tr-bg-surface-hover)] hover:text-[var(--tr-text-primary)]',
  };

  return (
    <button
      {...props}
      className={clsx(
        'inline-flex items-center justify-center gap-2 rounded-md border font-semibold transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:cursor-not-allowed disabled:opacity-50',
        sizes[size],
        variants[variant],
        className,
      )}
    >
      {icon}
      {children}
    </button>
  );
}

export function MetricStrip({
  theme,
  items,
  className,
}: {
  theme: ThemeMode;
  items: Array<{
    label: React.ReactNode;
    value: React.ReactNode;
    hint?: React.ReactNode;
    tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info';
  }>;
  className?: string;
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
    <div
      className={clsx(
        'grid overflow-hidden rounded-md border sm:grid-cols-2 lg:grid-cols-none lg:auto-cols-fr lg:grid-flow-col',
        workspace.border,
        className,
      )}
    >
      {items.map((item, index) => (
        <div
          key={index}
          className={clsx('min-w-0 px-3 py-2.5', index > 0 && 'border-t sm:border-l sm:border-t-0', workspace.border)}
        >
          <div className="flex items-baseline justify-between gap-3">
            <span className={clsx('truncate text-[11px] font-medium', workspace.textMuted)}>{item.label}</span>
            <span className={clsx('text-sm font-semibold', toneClass(item.tone))}>{item.value}</span>
          </div>
          {item.hint ? (
            <div className={clsx('mt-1 truncate text-[11px]', workspace.textSecondary)}>{item.hint}</div>
          ) : null}
        </div>
      ))}
    </div>
  );
}

export function WorkspaceBadge({
  theme,
  tone = 'neutral',
  dot = false,
  children,
  className,
}: {
  theme: ThemeMode;
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info';
  dot?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  const tones = {
    neutral:
      theme === 'dark'
        ? 'border-slate-800 bg-slate-950/70 text-slate-300'
        : 'border-slate-200 bg-slate-50 text-slate-600',
    success:
      theme === 'dark'
        ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-300'
        : 'border-emerald-200 bg-emerald-50 text-emerald-700',
    warning:
      theme === 'dark'
        ? 'border-amber-500/20 bg-amber-500/10 text-amber-300'
        : 'border-amber-200 bg-amber-50 text-amber-700',
    danger:
      theme === 'dark' ? 'border-rose-500/20 bg-rose-500/10 text-rose-300' : 'border-rose-200 bg-rose-50 text-rose-700',
    info:
      theme === 'dark' ? 'border-blue-500/20 bg-blue-500/10 text-blue-300' : 'border-blue-200 bg-blue-50 text-blue-700',
  };
  const dotClass = {
    neutral: 'bg-slate-400',
    success: 'bg-emerald-500',
    warning: 'bg-amber-500',
    danger: 'bg-rose-500',
    info: 'bg-blue-500',
  };

  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium',
        tones[tone],
        className,
      )}
    >
      {dot ? <span className={clsx('h-1.5 w-1.5 rounded-full', dotClass[tone])} /> : null}
      {children}
    </span>
  );
}
