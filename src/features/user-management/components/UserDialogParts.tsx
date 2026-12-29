import React from 'react';
import clsx from 'clsx';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { useUserManagementText } from '../hooks/useUserManagementText';

export function UserField({
  label,
  required = false,
  className,
  children,
}: {
  label: string;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const { theme } = useTheme();
  return (
    <label className={clsx('space-y-2', className)}>
      <span
        className={clsx(
          'text-[11px] font-semibold uppercase tracking-[0.18em]',
          theme === 'dark' ? 'text-slate-500' : 'text-slate-400',
        )}
      >
        {label}
        {required ? <span className="ml-1 text-rose-400">*</span> : null}
      </span>
      {children}
    </label>
  );
}

export function UserTextField({
  label,
  value,
  required,
  disabled,
  onChange,
}: {
  label: string;
  value: string;
  required?: boolean;
  disabled?: boolean;
  onChange?: (value: string) => void;
}) {
  const workspace = getWorkspaceStyles(useTheme().theme);
  return (
    <UserField label={label} required={required}>
      <input
        value={value}
        disabled={disabled}
        onChange={event => onChange?.(event.target.value)}
        className={clsx(
          'h-11 w-full rounded-xl border px-3.5 text-sm outline-none',
          disabled && 'opacity-70',
          workspace.input,
        )}
      />
    </UserField>
  );
}

export function UserDialogHeader({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme();
  return (
    <div
      className={clsx(
        'border-b px-5 py-4',
        getWorkspaceStyles(theme).border,
        theme === 'dark' ? 'bg-slate-950/40' : 'bg-slate-50/80',
      )}
    >
      {children}
    </div>
  );
}

export function UserDialogAside({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme();
  return (
    <aside
      className={clsx(
        'border-b p-5 lg:border-b-0 lg:border-r',
        getWorkspaceStyles(theme).border,
        theme === 'dark' ? 'bg-slate-950/25' : 'bg-white',
      )}
    >
      {children}
    </aside>
  );
}

export function UserDialogSection({ title, children }: { title: string; children: React.ReactNode }) {
  const workspace = getWorkspaceStyles(useTheme().theme);
  return (
    <section className={clsx('rounded-xl border p-4', workspace.surfaceSoft, workspace.border)}>
      <h3 className={clsx('text-sm font-semibold', workspace.textPrimary)}>{title}</h3>
      <div className="mt-4 grid gap-4 md:grid-cols-2">{children}</div>
    </section>
  );
}

const SUBMIT_CLASS = {
  primary: 'tr-button-primary rounded-xl bg-blue-600 hover:bg-blue-700',
  danger: 'rounded-xl bg-rose-700 hover:bg-rose-800',
};

export function UserDialogFooter({
  submitLabel,
  saving,
  tone = 'primary',
  onCancel,
  onSubmit,
}: {
  submitLabel: string;
  saving: boolean;
  tone?: keyof typeof SUBMIT_CLASS;
  onCancel: () => void;
  onSubmit: () => void;
}) {
  const workspace = getWorkspaceStyles(useTheme().theme);
  const label = useUserManagementText();
  return (
    <div className={clsx('flex items-center justify-end gap-3 border-t px-5 py-4', workspace.border)}>
      <button
        type="button"
        onClick={onCancel}
        className={clsx('rounded-xl border px-4 py-2.5 text-sm font-semibold transition', workspace.buttonSecondary)}
      >
        {label('cancel')}
      </button>
      <button
        type="button"
        disabled={saving}
        onClick={onSubmit}
        className={clsx(
          SUBMIT_CLASS[tone],
          'px-4 py-2.5 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-60',
        )}
      >
        {submitLabel}
      </button>
    </div>
  );
}
