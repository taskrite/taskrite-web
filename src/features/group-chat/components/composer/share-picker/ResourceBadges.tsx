import type React from 'react';
import clsx from 'clsx';

const TONES = {
  red: 'bg-red-100 text-red-700 border-red-300 dark:bg-red-900/40 dark:text-red-300 dark:border-red-700',
  orange:
    'bg-orange-100 text-orange-700 border-orange-300 dark:bg-orange-900/40 dark:text-orange-300 dark:border-orange-700',
  yellow:
    'bg-yellow-100 text-yellow-700 border-yellow-300 dark:bg-yellow-900/40 dark:text-yellow-300 dark:border-yellow-700',
  green: 'bg-green-100 text-green-700 border-green-300 dark:bg-green-900/40 dark:text-green-300 dark:border-green-700',
  blue: 'bg-blue-100 text-blue-700 border-blue-300 dark:bg-blue-900/40 dark:text-blue-300 dark:border-blue-700',
  purple:
    'bg-purple-100 text-purple-700 border-purple-300 dark:bg-purple-900/40 dark:text-purple-300 dark:border-purple-700',
  slate: 'bg-slate-200 text-slate-700 border-slate-400 dark:bg-slate-700 dark:text-slate-300 dark:border-slate-600',
};
type Tone = keyof typeof TONES;

const PRIORITY_TONES = new Map<string | undefined, Tone>([
  ['critical', 'red'],
  ['high', 'orange'],
  ['medium', 'yellow'],
]);
const STATUS_TONES = new Map<string | undefined, Tone>([
  ['open', 'green'],
  ['in progress', 'blue'],
  ['resolved', 'purple'],
]);

type BadgeSize = 'large' | 'small';

export function ResourceBadge({
  tone,
  size = 'small',
  children,
}: {
  tone: Tone;
  size?: BadgeSize;
  children: React.ReactNode;
}) {
  return (
    <span
      className={clsx(
        'rounded-full px-2 font-semibold border',
        size === 'large' ? 'py-1 text-[11px] uppercase tracking-[0.16em]' : 'py-0.5',
        TONES[tone],
      )}
    >
      {children}
    </span>
  );
}

type ValueBadgeProps = { value: string | undefined; label: string; size?: BadgeSize };

export function PriorityBadge({ value, label, size }: ValueBadgeProps) {
  return (
    <ResourceBadge tone={PRIORITY_TONES.get(value?.toLowerCase()) ?? 'blue'} size={size}>
      {label}
    </ResourceBadge>
  );
}

export function TicketStatusBadge({ value, label, size }: ValueBadgeProps) {
  return (
    <ResourceBadge tone={STATUS_TONES.get(value?.toLowerCase()) ?? 'slate'} size={size}>
      {label}
    </ResourceBadge>
  );
}
