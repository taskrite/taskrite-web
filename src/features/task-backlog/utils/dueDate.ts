import { formatDateSafe } from '@/features/task-management';
import { parsePickerDate } from '@/features/task-management/utils/taskDisplay';
import { translate, type Locale } from '@/i18n';
import { getDateLocale } from '@/lib/format/localeFormatting';

const DAY_MS = 86_400_000;
const DUE_SOON_DAYS = 2;

export type DueUrgency = 'overdue' | 'soon' | 'later';

export function startOfToday(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

/** How pressing a due date is; null without a (valid) date. Finished work is never pressing. */
export function dueUrgency(dueDate: string | null | undefined, completed: boolean, today: Date): DueUrgency | null {
  const due = parsePickerDate(dueDate ?? undefined);
  if (!due) return null;
  if (completed) return 'later';
  if (due < today) return 'overdue';
  return Math.round((due.getTime() - today.getTime()) / DAY_MS) <= DUE_SOON_DAYS ? 'soon' : 'later';
}

const DUE_LABEL_KEYS: Partial<Record<DueUrgency, string>> = {
  overdue: 'auto.taskBacklog_dueOverdue',
  soon: 'auto.taskBacklog_dueSoon',
};

/** The full due date text; pressing dates say so in words, because colour alone does not reach everyone. */
export function describeDueDate(dueDate: string | null | undefined, urgency: DueUrgency | null, locale: Locale) {
  if (!dueDate || !urgency) return '—';
  const date = formatDateSafe(dueDate);
  const key = DUE_LABEL_KEYS[urgency];
  return key ? translate(locale, key, { date }) : date;
}

export const formatShortDate = (date: Date, locale: Locale) =>
  date.toLocaleDateString(getDateLocale(locale), { day: 'numeric', month: 'short' });
