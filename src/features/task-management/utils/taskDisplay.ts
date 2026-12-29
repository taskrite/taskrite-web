import { translate, translateFor } from '@/i18n';
import type { ProductColumn, ProjectUserOption, SubTask, Task, TeamWorkloadInsight } from '../types';
import { localizeDefaultColumnLabel } from './board/columnLabels';
import { text } from '@/lib/api/payload';

export function getSafeDisplayName(value?: string | null, fallback: string = 'Unknown') {
  const trimmed = value?.trim();
  return trimmed ? trimmed : fallback;
}

export function getAvatarInitials(value?: string | null, fallback: string = '?') {
  const displayName = getSafeDisplayName(value, '');
  if (!displayName) return fallback;

  return (
    displayName
      .split(/\s+/)
      .filter(Boolean)
      .map(part => part[0])
      .join('')
      .substring(0, 2)
      .toUpperCase() || fallback
  );
}

export function getAvatarColorClass(value: string | null | undefined, palette: string[]) {
  const displayName = getSafeDisplayName(value, 'Unknown');
  const hash = displayName.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return palette[hash % palette.length];
}

export function formatDateSafe(dateString: string): string {
  if (!dateString) return '';
  const dateOnly = dateString.split('T')[0];
  const [year, month, day] = dateOnly.split('-');
  return `${day}.${month}.${year}`;
}

export function parsePickerDate(dateString?: string) {
  if (!dateString) return null;
  const parsed = new Date(`${dateString}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatPickerDate(date: Date | null) {
  if (!date) return '';
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function extractDateOnly(value?: string | Date | null) {
  if (!value) return '';
  if (typeof value === 'string') {
    const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
      return `${match[1]}-${match[2]}-${match[3]}`;
    }

    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? '' : formatPickerDate(parsed);
  }

  return formatPickerDate(value);
}

function parseClockTimeToSeconds(value: string): number | null {
  const match = value.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = Number(match[3] ?? '0');

  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    !Number.isInteger(seconds) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59 ||
    seconds < 0 ||
    seconds > 59
  ) {
    return null;
  }

  return hours * 3600 + minutes * 60 + seconds;
}

export function calculateHours(startTime: string, endTime: string): number {
  const startTotalSeconds = parseClockTimeToSeconds(startTime);
  const endTotalSeconds = parseClockTimeToSeconds(endTime);
  if (startTotalSeconds == null || endTotalSeconds == null) return 0;

  const secondsPerDay = 24 * 60 * 60;
  const diffSeconds =
    endTotalSeconds > startTotalSeconds
      ? endTotalSeconds - startTotalSeconds
      : endTotalSeconds + secondsPerDay - startTotalSeconds;

  return diffSeconds / 3600;
}

export function formatTime(hours: number, locale = 'tr') {
  const [seconds, minutes, hour] = locale.startsWith('tr') ? ['sn', 'dk', 'sa'] : ['s', 'm', 'h'];
  if (!Number.isFinite(hours) || hours <= 0) return `0${minutes}`;

  const totalSeconds = Math.round(hours * 3600);
  if (totalSeconds < 60) return `${totalSeconds}${seconds}`;

  const totalMinutes = Math.round(totalSeconds / 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;

  if (h === 0) return `${m}${minutes}`;
  if (m === 0) return `${h}${hour}`;
  return `${h}${hour} ${m}${minutes}`;
}

export function sanitizeDescriptionForPreview(text: string): string {
  return (
    text
      .replace(/```[\s\S]*?```/g, ' [Kod] ')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/(\*\*|__)(.*?)\1/g, '$2')
      .replace(/(\*|_)(.*?)\1/g, '$2')
      .replace(/~~(.*?)~~/g, '$1')
      .replace(/^#{1,6}\s+/gm, '')
      .replace(/^>\s?/gm, '')
      // List bullets and checklist boxes ("- [ ] item") read as noise in a one-line preview.
      .replace(/^\s*(?:[-*+]|\d+\.)\s+(?:\[[ xX]\]\s+)?/gm, '')
      .replace(/<[^>]*>/g, '')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{2,}/g, '\n')
      .replace(/[ \t]{2,}/g, ' ')
      .trim()
  );
}

export function formatTaskCardDueDate(
  value: string | Date | null | undefined,
  todayIso: string,
  locale: string,
  isCompleted = false,
) {
  const dueIso = extractDateOnly(value);
  if (!dueIso) return { label: '', isOverdue: false };

  const today = parsePickerDate(todayIso);
  const dueDate = parsePickerDate(dueIso);
  if (!today || !dueDate) return { label: formatDateSafe(dueIso), isOverdue: false };

  const dayMs = 24 * 60 * 60 * 1000;
  const diffDays = Math.round((dueDate.getTime() - today.getTime()) / dayMs);
  const isTurkish = locale.startsWith('tr');
  const isOverdue = diffDays < 0 && !isCompleted;

  if (isOverdue) return { label: translateFor(isTurkish, 'ui.utils.overdue'), isOverdue };
  if (diffDays === 0) return { label: translateFor(isTurkish, 'ui.utils.today'), isOverdue: false };
  if (diffDays === 1) return { label: translateFor(isTurkish, 'ui.utils.tomorrow'), isOverdue: false };

  return {
    label: dueDate.toLocaleDateString(isTurkish ? 'tr-TR' : 'en-US', {
      month: 'short',
      day: 'numeric',
    }),
    isOverdue: false,
  };
}

/** Workflow state shown to users; derived from the board column (the task's own status field can lag behind). */
// A single task reads in the singular ("Planlandı"); column headers keep the phase names ("Planlananlar").
export function workflowStatusLabel(status: string | null | undefined, locale: string): string {
  if (status === 'done' || status === 'production') return translate(locale, 'ui.taskWorkflowStatus.done');
  if (status === 'review' || status === 'ready-to-deploy') return translate(locale, 'ui.taskWorkflowStatus.inReview');
  if (status === 'inprogress' || status === 'in-progress') return translate(locale, 'ui.taskWorkflowStatus.inProgress');
  return translate(locale, 'ui.taskWorkflowStatus.planned');
}

export function getColumnStatusLabel(status: string | null | undefined, locale: string): string {
  if (status === 'done') {
    return translate(locale, 'ui.utils.completed');
  }
  if (status === 'review') {
    return translate(locale, 'ui.utils.review');
  }
  if (status === 'inprogress') {
    return translate(locale, 'ui.utils.progress2');
  }
  return translate(locale, 'ui.utils.planned');
}

export function isColumnDoneLike(
  column?: {
    status?: string | null;
    columnName?: string | null;
    columnLabel?: string | null;
    icon?: string | null;
    color?: string | null;
  } | null,
): boolean {
  if (!column) return false;

  // A column's own workflow status decides; the name, icon and color cues are only for columns saved without one.
  if (column.status === 'todo' || column.status === 'inprogress' || column.status === 'review') return false;
  const status = (column.status ?? column.columnName ?? column.columnLabel ?? '').toString().toLowerCase();
  if (
    status.includes('done') ||
    status.includes('production') ||
    status.includes('completed') ||
    status.includes('complete')
  ) {
    return true;
  }

  const icon = (column.icon ?? '').toString().toLowerCase();
  const doneIcons = ['\u2705', '\u2714', 'check', 'tick'];
  if (doneIcons.some(doneIcon => icon.includes(doneIcon))) return true;

  const color = (column.color ?? '').toString().toLowerCase();
  return color.includes('green') || color.includes('emerald') || color.includes('success');
}

export function countOpenOverdueTasks<
  TTask extends { dueDate?: string | Date | null; productColumnId?: number | null },
  TColumn extends {
    id: number;
    status?: string | null;
    columnName?: string | null;
    columnLabel?: string | null;
    icon?: string | null;
    color?: string | null;
  },
>(
  tasks: TTask[],
  columns: TColumn[],
  todayIso: string,
  isColumnDone: (column?: TColumn | null) => boolean = isColumnDoneLike,
): number {
  // Preserve find's first duplicate and NaN semantics without an O(columns) scan per task.
  const indexed = new Map<number, TColumn>();
  for (const column of columns) if (!Number.isNaN(column.id) && !indexed.has(column.id)) indexed.set(column.id, column);
  let count = 0;
  for (const task of tasks) {
    if (!task.dueDate || isColumnDone(indexed.get(task.productColumnId!) ?? null)) continue;
    const dueDate = extractDateOnly(task.dueDate);
    if (dueDate && dueDate < todayIso) count++;
  }
  return count;
}

export function isTaskOverdue<
  TTask extends { dueDate?: string | Date | null },
  TColumn extends {
    status?: string | null;
    columnName?: string | null;
    columnLabel?: string | null;
    icon?: string | null;
    color?: string | null;
  },
>(
  task: TTask | null | undefined,
  column: TColumn | null | undefined,
  todayIso: string,
  isColumnDone: (column?: TColumn | null) => boolean = isColumnDoneLike,
): boolean {
  if (!task?.dueDate || isColumnDone(column ?? null)) return false;

  const dueDate = extractDateOnly(task.dueDate);
  return Boolean(dueDate) && dueDate < todayIso;
}

export function getSubtaskCompletionStats(subtasks: Pick<SubTask, 'isCompleted'>[]) {
  const completed = subtasks.filter(subtask => subtask.isCompleted).length;
  const remaining = Math.max(subtasks.length - completed, 0);
  const percent = subtasks.length > 0 ? Math.round((completed / subtasks.length) * 100) : 0;

  return { completed, remaining, percent };
}

type BuildTeamWorkloadInsightsInput = {
  users: ProjectUserOption[];
  tasks: Task[];
  columns: ProductColumn[];
  currentTaskId?: number | null;
  todayIso: string;
  dueSoonIso: string;
  isColumnDone?: (column?: ProductColumn | null) => boolean;
};

export function buildTeamWorkloadInsights({
  users,
  tasks,
  columns,
  currentTaskId = null,
  todayIso,
  dueSoonIso,
  isColumnDone = isColumnDoneLike,
}: BuildTeamWorkloadInsightsInput): TeamWorkloadInsight[] {
  if (users.length === 0) return [];

  // Only the built-in completion policy is pure. Custom callbacks retain the
  // original per-user scan, including invocation order and any side effects.
  let assignedByUser: Task[][] | undefined;
  if (isColumnDone === isColumnDoneLike) {
    const grouped: Task[][] = users.map(() => []);
    const usersById = new Map<number, number[]>();
    const usersByName = new Map<string, number[]>();
    users.forEach((projectUser, index) => {
      if (projectUser.userId > 0) {
        const rows = usersById.get(projectUser.userId) ?? [];
        rows.push(index);
        usersById.set(projectUser.userId, rows);
      }
      if (projectUser.name) {
        const rows = usersByName.get(projectUser.name) ?? [];
        rows.push(index);
        usersByName.set(projectUser.name, rows);
      }
    });
    const columnsById = new Map<number, ProductColumn>();
    for (const column of columns) {
      if (!Number.isNaN(column.id) && !columnsById.has(column.id)) columnsById.set(column.id, column);
    }
    tasks.forEach(task => {
      if (currentTaskId && task.id === currentTaskId) return;
      const idRows = usersById.get(task.assigneeId!);
      const nameRows = usersByName.get(task.assignee);
      if (!idRows?.length && !nameRows?.length) return;
      if (isColumnDone(columnsById.get(task.productColumnId!) ?? null)) return;

      // Both lists contain ascending user-row positions. Merge their union so
      // id+name counts once per row, while duplicate users remain distinct.
      let idIndex = 0,
        nameIndex = 0;
      while (idIndex < (idRows?.length ?? 0) || nameIndex < (nameRows?.length ?? 0)) {
        const idRow = idRows?.[idIndex] ?? Infinity;
        const nameRow = nameRows?.[nameIndex] ?? Infinity;
        const row = Math.min(idRow, nameRow);
        if (idRow === row) idIndex++;
        if (nameRow === row) nameIndex++;
        grouped[row].push(task);
      }
    });
    assignedByUser = grouped;
  }

  return users
    .map((projectUser, userIndex) => {
      const assignedTasks = assignedByUser
        ? assignedByUser[userIndex]
        : tasks.filter(task => {
            if (currentTaskId && task.id === currentTaskId) return false;
            const sameAssignee =
              (projectUser.userId > 0 && task.assigneeId === projectUser.userId) ||
              (projectUser.name && task.assignee === projectUser.name);
            if (!sameAssignee) return false;

            const taskColumn = columns.find(column => column.id === task.productColumnId) ?? null;
            return !isColumnDone(taskColumn);
          });

      const openTasks = assignedTasks.length;
      const storyPoints = assignedTasks.reduce((sum, task) => sum + (Number(task.storyPoints) || 0), 0);
      const urgentTasks = assignedTasks.filter(task => task.priority === 'high' || task.priority === 'critical').length;
      const dueSoonTasks = assignedTasks.filter(task => {
        const dueDate = extractDateOnly(task.dueDate);
        if (!dueDate) return false;
        return dueDate >= todayIso && dueDate <= dueSoonIso;
      }).length;

      return {
        userId: projectUser.userId,
        name: projectUser.name,
        avatarUrl: projectUser.avatarUrl ?? null,
        profileImageUrl: projectUser.profileImageUrl ?? null,
        openTasks,
        storyPoints,
        urgentTasks,
        dueSoonTasks,
        score: openTasks * 10 + storyPoints * 2 + urgentTasks * 5 + dueSoonTasks * 3,
      };
    })
    .sort(
      (a, b) =>
        a.score - b.score || a.openTasks - b.openTasks || a.storyPoints - b.storyPoints || a.name.localeCompare(b.name),
    );
}

export type ColumnColorOption = {
  name: string;
  label: string;
  accent: string;
  surface: string;
};

/** Column icons are stored as line-icon keys; older columns may still hold an emoji or a legacy key. */
export const COLUMN_ICON_OPTIONS = ['note', 'gear', 'eye', 'check', 'rocket', 'pin', 'target', 'hourglass'] as const;
export type ColumnIconKey = (typeof COLUMN_ICON_OPTIONS)[number] | 'x' | 'sparkle' | 'wrench' | 'chart';

/** 24x24 stroke paths for every icon key, including the few kept only to show old emoji values. */
export const COLUMN_ICON_PATHS: Record<ColumnIconKey, string> = {
  note: 'M8 4h8l4 4v12H4V4h4M8 12h8M8 16h5',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12h2M3 12h2M12 3v2M12 19v2M17 7l1.5-1.5M5.5 18.5L7 17M17 17l1.5 1.5M5.5 5.5L7 7',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  check: 'M5 12l5 5 9-10',
  rocket: 'M5 19l3-1 8-8a4 4 0 0 0-6-6l-8 8-1 3 4 4zM14 6l4 4',
  pin: 'M12 17v5M8 3h8l-1 6 3 3v2H6v-2l3-3-1-6z',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  hourglass: 'M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9',
  x: 'M6 6l12 12M18 6L6 18',
  sparkle: 'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z',
  wrench: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
};

const LEGACY_COLUMN_ICON_MAP: Record<string, ColumnIconKey> = {
  '📝': 'note',
  '⚙️': 'gear',
  '⚙': 'gear',
  '👀': 'eye',
  '✅': 'check',
  '🚀': 'rocket',
  '📌': 'pin',
  '🎯': 'target',
  '⏳': 'hourglass',
  '❌': 'x',
  '✨': 'sparkle',
  '🔧': 'wrench',
  '📊': 'chart',
  'list-todo': 'note',
  'loader-circle': 'hourglass',
  'circle-check': 'check',
  'check-circle': 'check',
};

/** The icon key to draw for a stored column icon; unknown values fall back to the note icon. */
export function normalizeColumnIcon(icon: string | null | undefined): ColumnIconKey {
  const trimmed = (icon ?? '').trim();
  if (!trimmed) return 'note';
  if (Object.prototype.hasOwnProperty.call(COLUMN_ICON_PATHS, trimmed)) return trimmed as ColumnIconKey;
  return LEGACY_COLUMN_ICON_MAP[trimmed] ?? LEGACY_COLUMN_ICON_MAP[trimmed.toLowerCase()] ?? 'note';
}

/** Column accent colors, matching the labels the column form gives them; older names keep their own hue. */
const COLUMN_COLOR_SWATCHES: Record<string, string> = {
  blue: '#94a3b8',
  yellow: '#f59e0b',
  purple: '#0ea5e9',
  cyan: '#06b6d4',
  green: '#10b981',
  sky: '#0ea5e9',
  violet: '#8b5cf6',
  amber: '#f59e0b',
  emerald: '#10b981',
  red: '#ef4444',
  rose: '#f43f5e',
  pink: '#ec4899',
  slate: '#64748b',
};

export function columnAccentColor(color: string | null | undefined): string {
  return COLUMN_COLOR_SWATCHES[String(color || '').toLowerCase()] ?? '#94a3b8';
}

export function getColumnColorOptions(locale: string): ColumnColorOption[] {
  return [
    { name: 'blue', label: translate(locale, 'ui.utils.neutral'), accent: 'bg-slate-400', surface: 'bg-slate-500/80' },
    { name: 'yellow', label: translate(locale, 'ui.utils.warning'), accent: 'bg-amber-300', surface: 'bg-amber-400' },
    { name: 'purple', label: translate(locale, 'ui.utils.focus'), accent: 'bg-sky-300', surface: 'bg-sky-500' },
    { name: 'cyan', label: translate(locale, 'ui.utils.info'), accent: 'bg-cyan-300', surface: 'bg-cyan-400' },
    { name: 'green', label: translate(locale, 'ui.utils.done'), accent: 'bg-emerald-300', surface: 'bg-emerald-500' },
  ];
}

export function getColumnColorOption(name: string | null | undefined, locale: string): ColumnColorOption {
  const options = getColumnColorOptions(locale);
  return options.find(option => option.name === name) ?? options[0];
}

export function formatHistoryFieldLabel(field: string | null | undefined, locale: string): string {
  if (!field) return translate(locale, 'ui.utils.noField');

  const fieldMap: Record<string, string> = {
    IsCompleted: translate(locale, 'ui.utils.completionStatus'),
    SubTaskIsCompleted: translate(locale, 'ui.utils.subtaskStatus'),
    Status: translate(locale, 'ui.utils.status'),
    DueDate: translate(locale, 'ui.utils.dueDate'),
    Assignee: translate(locale, 'ui.utils.assignee'),
    StoryPoints: 'Story point',
    Priority: translate(locale, 'ui.utils.priority'),
    Title: translate(locale, 'ui.utils.title'),
    Description: translate(locale, 'ui.utils.description'),
    TaskType: translate(locale, 'taskPlanning.typeLabel'),
    ParentTask: translate(locale, 'taskPlanning.epic'),
    AcceptanceCriteria: translate(locale, 'taskPlanning.acceptanceCriteria'),
    OriginalEstimate: translate(locale, 'taskPlanning.originalEstimate'),
    RemainingEstimate: translate(locale, 'taskPlanning.remainingEstimate'),
    BlockedBy: translate(locale, 'taskPlanning.blockedBy'),
    RelatesTo: translate(locale, 'taskPlanning.relatesTo'),
  };

  const normalizedField = field.split('.').pop() ?? field;
  if (fieldMap[normalizedField]) return fieldMap[normalizedField];

  return normalizedField
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/_/g, ' ')
    .trim();
}

export function formatHistoryValue(value: string | null | undefined, locale: string): string {
  if (!value) return '-';

  const normalizedValue = value.toLowerCase();
  if (normalizedValue === 'true') return translate(locale, 'ui.utils.true');
  if (normalizedValue === 'false') return translate(locale, 'ui.utils.false');
  if (normalizedValue === 'todo') return translate(locale, 'ui.utils.do');
  if (normalizedValue === 'in-progress' || normalizedValue === 'inprogress')
    return translate(locale, 'ui.utils.progress');
  if (normalizedValue === 'review') return translate(locale, 'ui.utils.review2');
  if (normalizedValue === 'ready-to-deploy') return translate(locale, 'ui.utils.readyDeploy');
  if (normalizedValue === 'production') return translate(locale, 'ui.utils.production');
  // Priorities are stored as English codes ("medium", "low"); default board columns as English names ("In Progress").
  const priorityKey = HISTORY_PRIORITY_KEYS[normalizedValue];
  if (priorityKey) return translate(locale, `ui.taskHistoryPanel.${priorityKey}`);

  return localizeDefaultColumnLabel(value, locale);
}

const HISTORY_PRIORITY_KEYS: Record<string, string> = {
  low: 'priorityLow',
  medium: 'priorityMedium',
  high: 'priorityHigh',
  critical: 'priorityCritical',
  urgent: 'priorityUrgent',
};

export function parseTaskIdParam(value: string | null): number | null {
  if (!value) return null;

  const direct = Number(value);
  if (!Number.isNaN(direct)) {
    return direct;
  }

  const suffixMatch = value.match(/(\d+)$/);
  if (!suffixMatch) {
    return null;
  }

  const parsed = Number(suffixMatch[1]);
  return Number.isNaN(parsed) ? null : parsed;
}

export function buildDisplayName(item: unknown): string {
  const name = text(item, ['name', 'Name']).trim();
  const surname = text(item, ['surname', 'Surname']).trim();
  const fullName = `${name} ${surname}`.trim();
  if (fullName) return fullName;

  const direct = text(item, ['fullName', 'FullName', 'displayName', 'DisplayName']).trim();
  if (direct) return direct;

  return text(item, ['username', 'Username', 'code', 'Code']).trim();
}
