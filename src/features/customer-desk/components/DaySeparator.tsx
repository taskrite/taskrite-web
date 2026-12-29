import clsx from 'clsx';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { Theme } from '../types';

/** Date line between the messages of two days. */
export function DaySeparator({ theme, label }: { theme: Theme; label: string }) {
  const workspace = getWorkspaceStyles(theme);
  const line = clsx('h-px flex-1', theme === 'dark' ? 'bg-slate-800' : 'bg-slate-200');
  return (
    <li aria-hidden="true" className="flex items-center gap-3 py-1">
      <span className={line} />
      <span className={clsx('text-[11px] font-semibold uppercase tracking-wide', workspace.textMuted)}>{label}</span>
      <span className={line} />
    </li>
  );
}
