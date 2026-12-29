import type { CSSProperties } from 'react';
import type { PriorityInfoMap, StatusInfoMap } from '../types';

export function buildStatusInfo(t: (key: string) => string): StatusInfoMap {
  return {
    open: {
      label: t('supportTickets.statusLabels.open'),
      color: 'text-slate-600 dark:text-slate-400',
      bg: 'bg-slate-50 dark:bg-slate-900/20 border-l-4 border-slate-500',
    },
    'in-progress': {
      label: t('supportTickets.statusLabels.inProgress'),
      color: 'text-blue-600 dark:text-blue-400',
      bg: 'bg-blue-50 dark:bg-blue-900/20 border-l-4 border-blue-500',
    },
    resolved: {
      label: t('supportTickets.statusLabels.resolved'),
      color: 'text-indigo-600 dark:text-indigo-400',
      bg: 'bg-indigo-50 dark:bg-indigo-900/20 border-l-4 border-indigo-500',
    },
    closed: {
      label: t('supportTickets.statusLabels.closed'),
      color: 'text-slate-600 dark:text-slate-400',
      bg: 'bg-slate-50 dark:bg-slate-900/20 border-l-4 border-slate-500',
    },
    reopened: {
      label: t('supportTickets.statusLabels.reopened'),
      color: 'text-amber-700 dark:text-amber-300',
      bg: 'bg-amber-50 dark:bg-amber-900/20 border-l-4 border-amber-500',
    },
    completed: {
      label: t('supportTickets.statusLabels.completed'),
      color: 'text-emerald-700 dark:text-emerald-300',
      bg: 'bg-emerald-50 dark:bg-emerald-900/20 border-l-4 border-emerald-500',
    },
  };
}

export function buildPriorityInfo(t: (key: string) => string): PriorityInfoMap {
  return {
    low: { label: t('supportTickets.priorityLabels.low'), color: 'text-slate-600', icon: '' },
    medium: { label: t('supportTickets.priorityLabels.medium'), color: 'text-blue-600', icon: '' },
    high: { label: t('supportTickets.priorityLabels.high'), color: 'text-indigo-600', icon: '' },
    critical: { label: t('supportTickets.priorityLabels.critical'), color: 'text-red-700 font-bold', icon: '' },
  };
}

const STATUS_SELECT_BASE =
  'text-xs font-semibold rounded-md border px-3 py-1.5 focus:outline-none transition-colors cursor-pointer';
const STATUS_SELECT_TONES: Record<string, string> = {
  open: 'bg-slate-100 border-slate-300 text-slate-700 dark:bg-slate-800 dark:border-slate-600 dark:text-slate-300',
  'in-progress':
    'bg-blue-50 border-blue-300 text-blue-700 dark:bg-blue-900/30 dark:border-blue-600/60 dark:text-blue-300',
  resolved:
    'bg-indigo-50 border-indigo-300 text-indigo-700 dark:bg-indigo-900/30 dark:border-indigo-600/60 dark:text-indigo-300',
};
const STATUS_SELECT_DEFAULT =
  'bg-slate-200 border-slate-300 text-slate-500 dark:bg-slate-700 dark:border-slate-600 dark:text-slate-400';

export function statusSelectStyle(status: string): string {
  return `${STATUS_SELECT_BASE} ${STATUS_SELECT_TONES[status] ?? STATUS_SELECT_DEFAULT}`;
}

const PRIORITY_CHIP_SIZES = { sm: 'px-2.5 py-1 text-xs', xs: 'px-2 py-0.5 text-[11px]' };
const PRIORITY_CHIP_TONES: Record<string, string> = {
  critical:
    'bg-red-50 text-red-700 border border-red-200 dark:bg-red-900/40 dark:text-red-300 dark:border dark:border-red-700/50',
  high: 'bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-900/40 dark:text-indigo-300 dark:border dark:border-indigo-700/50',
  medium:
    'bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-900/40 dark:text-blue-300 dark:border dark:border-blue-700/50',
};
const PRIORITY_CHIP_DEFAULT =
  'bg-slate-100 text-slate-500 border border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border dark:border-slate-600';

export function priorityChip(priority: string, size: 'sm' | 'xs' = 'xs'): string {
  const tone = PRIORITY_CHIP_TONES[priority] ?? PRIORITY_CHIP_DEFAULT;
  return `${PRIORITY_CHIP_SIZES[size]} rounded-md font-semibold uppercase tracking-wide ${tone}`;
}

export const supportModalStyles = {
  modalShell: 'border border-tr-border bg-tr-surface shadow-lg',
  modalField:
    'border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white dark:border dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-500/80 dark:focus:bg-slate-800',
  modalLabel: 'text-slate-600 dark:text-slate-400',
};

/** Native select popups ignore Tailwind classes, so their colours are set inline. */
const nativeSelectStyle = (colorScheme: 'dark' | 'light'): CSSProperties => ({
  colorScheme,
  WebkitAppearance: 'none',
  MozAppearance: 'none',
  appearance: 'none',
});
const NATIVE_SELECT_STYLES: Record<
  'dark' | 'light',
  { nativeSelectThemeStyle: CSSProperties; nativeOptionStyle: CSSProperties }
> = {
  dark: {
    nativeSelectThemeStyle: nativeSelectStyle('dark'),
    nativeOptionStyle: { backgroundColor: '#0f172a', color: '#e2e8f0' },
  },
  light: {
    nativeSelectThemeStyle: nativeSelectStyle('light'),
    nativeOptionStyle: { backgroundColor: '#ffffff', color: '#0f172a' },
  },
};

export function nativeSelectStyles(theme: 'light' | 'dark') {
  return NATIVE_SELECT_STYLES[theme];
}
