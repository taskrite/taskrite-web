import React from 'react';
import clsx from 'clsx';
import type { Theme } from '../types';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { initials } from '../utils/deskModel';

const AVATAR_TONES = [
  'bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-200',
  'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-200',
  'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200',
  'bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-200',
  'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-200',
  'bg-cyan-100 text-cyan-700 dark:bg-cyan-500/15 dark:text-cyan-200',
];

function toneFor(value: string) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}

export function InitialsAvatar({
  name,
  size = 'md',
  square = false,
  className,
}: {
  name?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  square?: boolean;
  className?: string;
}) {
  const dimensions = {
    xs: 'h-6 w-6 text-[11px]',
    sm: 'h-8 w-8 text-[11px]',
    md: 'h-10 w-10 text-xs',
    lg: 'h-12 w-12 text-sm',
  }[size];
  return (
    <span
      aria-hidden="true"
      className={clsx(
        'inline-flex shrink-0 select-none items-center justify-center font-semibold',
        square ? 'rounded-lg' : 'rounded-full',
        dimensions,
        toneFor(name ?? ''),
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}

export function FieldLabel({
  theme,
  htmlFor,
  children,
  hint,
}: {
  theme: Theme;
  htmlFor?: string;
  children: React.ReactNode;
  hint?: React.ReactNode;
}) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <div className="mb-1.5 flex items-baseline justify-between gap-3">
      <label htmlFor={htmlFor} className={clsx('text-[13px] font-semibold', workspace.textLabel)}>
        {children}
      </label>
      {hint ? <span className={clsx('text-[11px]', workspace.textMuted)}>{hint}</span> : null}
    </div>
  );
}

export function FieldError({ id, message }: { id?: string; message?: string | null }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-300">
      {message}
    </p>
  );
}

export function inputClass(theme: Theme, invalid = false) {
  const workspace = getWorkspaceStyles(theme);
  return clsx(
    'w-full rounded-lg border px-3 py-2 text-sm outline-none transition-colors',
    workspace.input,
    invalid && 'border-red-400 focus:border-red-500 dark:border-red-500/60',
  );
}

export function CompactSelect({
  theme,
  value,
  onChange,
  label,
  children,
  disabled,
  className,
}: {
  theme: Theme;
  value: string;
  onChange: (value: string) => void;
  label: string;
  children: React.ReactNode;
  disabled?: boolean;
  className?: string;
}) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <select
      aria-label={label}
      title={label}
      value={value}
      disabled={disabled}
      onChange={event => onChange(event.target.value)}
      className={clsx(
        'h-9 min-w-0 rounded-lg border px-2.5 text-[13px] font-medium outline-none transition-colors disabled:opacity-60',
        workspace.input,
        className,
      )}
    >
      {children}
    </select>
  );
}

export function IconButton({
  theme,
  label,
  onClick,
  children,
  className,
  disabled,
}: {
  theme: Theme;
  label: string;
  onClick?: () => void;
  children: React.ReactNode;
  className?: string;
  disabled?: boolean;
}) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={clsx(
        'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500 disabled:opacity-50',
        workspace.buttonGhost,
        className,
      )}
    >
      {children}
    </button>
  );
}

export function EmptyPanel({
  theme,
  icon,
  title,
  description,
  action,
  className,
}: {
  theme: Theme;
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <div className={clsx('flex flex-col items-center justify-center px-6 py-12 text-center', className)}>
      {icon ? (
        <div className={clsx('mb-4 flex h-12 w-12 items-center justify-center rounded-xl border', workspace.badge)}>
          {icon}
        </div>
      ) : null}
      <p className={clsx('text-sm font-semibold', workspace.textPrimary)}>{title}</p>
      {description ? (
        <p className={clsx('mt-1.5 max-w-sm text-[13px] leading-5', workspace.textSecondary)}>{description}</p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function SkeletonRows({ theme, rows = 6 }: { theme: Theme; rows?: number }) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <div aria-hidden="true">
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={index}
          className={clsx('animate-pulse border-b px-4 py-4 motion-reduce:animate-none', workspace.border)}
        >
          <div className="h-3 w-1/3 rounded bg-slate-400/20" />
          <div className="mt-2.5 h-3.5 w-3/4 rounded bg-slate-400/25" />
          <div className="mt-2.5 h-3 w-1/2 rounded bg-slate-400/15" />
        </div>
      ))}
    </div>
  );
}
