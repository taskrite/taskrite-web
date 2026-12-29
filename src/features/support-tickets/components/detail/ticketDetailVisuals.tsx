import React from 'react';
import type { SlaTone } from '../../types';

/** Outline and icon colour of a timeline entry. */
const TONES = {
  emerald:
    'bg-white border-emerald-400 text-emerald-600 dark:bg-slate-900 dark:border-emerald-700 dark:text-emerald-400',
  blue: 'bg-white border-blue-400 text-blue-600 dark:bg-slate-900 dark:border-blue-700 dark:text-blue-400',
  amber: 'bg-white border-amber-400 text-amber-600 dark:bg-slate-900 dark:border-amber-700 dark:text-amber-400',
  indigo: 'bg-white border-indigo-400 text-indigo-600 dark:bg-slate-900 dark:border-indigo-700 dark:text-indigo-400',
  slate: 'bg-white border-slate-400 text-slate-600 dark:bg-slate-900 dark:border-slate-600 dark:text-slate-400',
  red: 'bg-white border-red-400 text-red-600 dark:bg-slate-900 dark:border-red-700 dark:text-red-400',
  neutral: 'bg-white border-slate-300 text-slate-500 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-400',
};

const PERSON_PATH = 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z';

const ACTIONS: Record<string, { bubble: string; path: string }> = {
  created: { bubble: TONES.emerald, path: 'M12 4v16m8-8H4' },
  status_changed: {
    bubble: TONES.blue,
    path: 'M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15',
  },
  priority_changed: { bubble: TONES.amber, path: 'M5 3l14 0M5 3v18M5 3l7 4 7-4' },
  assigned: { bubble: TONES.indigo, path: PERSON_PATH },
  assignment_changed: { bubble: TONES.indigo, path: PERSON_PATH },
  task_created: { bubble: TONES.emerald, path: 'M9 12l2 2 4-4M7 4h10a2 2 0 012 2v14l-4-2-4 2-4-2-4 2V6a2 2 0 012-2z' },
  response_added: {
    bubble: TONES.slate,
    path: 'M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z',
  },
  attachment_added: {
    bubble: TONES.slate,
    path: 'M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13',
  },
  deleted: {
    bubble: TONES.red,
    path: 'M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16',
  },
};

/** Icon and colours for a history entry; unknown actions get a neutral ring. */
export function getHistoryIcon(actionType: string): { bubble: string; icon: React.ReactNode } {
  const action = ACTIONS[actionType];
  return {
    bubble: action?.bubble ?? TONES.neutral,
    icon: (
      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        {action ? (
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={action.path} />
        ) : (
          <circle cx="12" cy="12" r="9" strokeWidth={2} />
        )}
      </svg>
    ),
  };
}

const CHIP_TONES: Record<SlaTone, string> = {
  neutral:
    'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-400',
  info: 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800/60 dark:bg-blue-950/40 dark:text-blue-300',
  warning:
    'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300',
  danger: 'border-red-200 bg-red-50 text-red-700 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300',
  success:
    'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300',
};

export function toneChip(tone: SlaTone, label: string) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${CHIP_TONES[tone]}`}
    >
      {label}
    </span>
  );
}
