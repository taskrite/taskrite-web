import { translate } from '@/i18n';

/** Work types a task can have. Existing tasks are "task". */
export const TASK_TYPES = ['story', 'bug', 'task', 'epic'] as const;
export type TaskType = (typeof TASK_TYPES)[number];

/** Task priorities, most urgent first. "critical" is the blocker level. */
export const TASK_PRIORITIES = ['critical', 'high', 'medium', 'low'] as const;
export type TaskPriorityLevel = (typeof TASK_PRIORITIES)[number];

export const normalizeTaskType = (value: unknown): TaskType | undefined => {
  const normalized = String(value ?? '')
    .trim()
    .toLowerCase();
  return (TASK_TYPES as readonly string[]).includes(normalized) ? (normalized as TaskType) : undefined;
};

const isTaskPriority = (value: unknown): value is TaskPriorityLevel =>
  (TASK_PRIORITIES as readonly string[]).includes(String(value));

/** 0 for critical … 3 for low; unknown values sort last. */
export const priorityRank = (priority: unknown) => {
  const index = (TASK_PRIORITIES as readonly string[]).indexOf(String(priority));
  return index < 0 ? TASK_PRIORITIES.length : index;
};

export const priorityLabel = (priority: unknown, locale: string) =>
  translate(locale, `taskManagement.${isTaskPriority(priority) ? priority : 'medium'}`);

/** Dot / badge colour per priority, shared by board, list, detail and backlog. */
export const priorityDotClass = (priority: unknown) => {
  switch (priority) {
    case 'critical':
      return 'bg-red-700';
    case 'high':
      return 'bg-red-500';
    case 'medium':
      return 'bg-amber-400';
    default:
      return 'bg-emerald-500';
  }
};

export const taskTypeLabel = (type: unknown, locale: string) =>
  translate(locale, `taskPlanning.type.${normalizeTaskType(type) ?? 'task'}`);

export const TASK_TYPE_ICONS: Record<TaskType, string> = { story: '📗', bug: '🐞', task: '☑️', epic: '⚡' };

/** "2s 30d" / "2h 30m" style text for a minute count; empty for null. */
export const formatEstimate = (minutes: number | null | undefined, locale: string) => {
  if (minutes == null || !Number.isFinite(minutes)) return '';
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const h = translate(locale, 'taskPlanning.hourShort');
  const m = translate(locale, 'taskPlanning.minuteShort');
  if (hours && rest) return `${hours}${h} ${rest}${m}`;
  return hours ? `${hours}${h}` : `${rest}${m}`;
};

/**
 * Parses an estimate typed by a person: "3" or "1,5" (hours), "2h 30m", "2s 30d", "90m".
 * Returns null for an empty value and NaN for anything it cannot read.
 */
export const parseEstimate = (raw: string): number | null => {
  const text = raw.trim().toLowerCase().replace(',', '.');
  if (!text) return null;
  if (/^\d+(\.\d+)?$/.test(text)) return Math.round(Number(text) * 60);
  const match = /^(?:(\d+(?:\.\d+)?)\s*[hs])?\s*(?:(\d+)\s*[md](?:k|in)?)?$/.exec(text);
  if (!match || (!match[1] && !match[2])) return Number.NaN;
  return Math.round(Number(match[1] ?? 0) * 60) + Number(match[2] ?? 0);
};

/** Tasks currently in a column against its WIP limit; null when the column has no limit. */
export const wipState = (count: number, limit: number | null | undefined) => {
  if (!limit) return null;
  return { count, limit, over: count > limit, atLimit: count === limit };
};

/** Whole days from today to a yyyy-MM-dd end date (inclusive of today); negative once it has passed. */
export const daysUntil = (endDate: string | null | undefined, today = new Date()) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(endDate ?? '');
  if (!match) return null;
  const end = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const start = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((end - start) / 86_400_000);
};

/**
 * Asks before a move pushes a column over its WIP limit. Resolves true when the move may go ahead.
 * `currentCount` is the number of tasks already in the target column (the moving task excluded).
 */
export async function confirmWipLimit(
  task: { productColumnId?: number | null },
  targetColumnId: number,
  columns: Array<{ id: number; columnLabel?: string; wipLimit?: number | null }>,
  currentCount: number,
  locale: string,
  confirm: (options: import('@/context/AppDialogContext').DialogOptions) => Promise<boolean>,
): Promise<boolean> {
  if (task.productColumnId === targetColumnId) return true;
  const column = columns.find(item => item.id === targetColumnId);
  if (!column?.wipLimit || currentCount + 1 <= column.wipLimit) return true;
  return confirm({
    title: translate(locale, 'taskPlanning.wipConfirmTitle'),
    description: translate(locale, 'taskPlanning.wipConfirm', {
      column: column.columnLabel ?? '',
      limit: column.wipLimit,
      count: currentCount + 1,
    }),
    confirmText: translate(locale, 'taskPlanning.wipConfirmAction'),
    cancelText: translate(locale, 'definitionOfDone.cancel'),
    variant: 'normal',
  });
}

/** The estimate scale offered everywhere a story point is picked (Fibonacci, up to 21 for large stories). */
export const STORY_POINT_SCALE = [1, 2, 3, 5, 8, 13, 21] as const;
