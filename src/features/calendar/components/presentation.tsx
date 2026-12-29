import React from 'react';
import { differenceInCalendarDays, parseISO, startOfDay } from 'date-fns';
import { translate } from '@/i18n';
import { workflowStatusLabel } from '@/features/task-management/utils/taskDisplay';
import { taskKey } from '@/features/task-management/utils/taskKey';
import { PriorityBars } from '@/components/ui/PriorityBars';
import type { CalendarTaskItem } from '../types';

// Shared presentation for calendar tasks: the same status pill, priority bars and task key as the rest of TaskRite.

const DONE = new Set(['done', 'production', 'completed', 'resolved', 'closed']);

const languageOf = (localeCode?: string): 'tr' | 'en' => (/^tr/i.test(localeCode ?? '') ? 'tr' : 'en');

export function isTaskDone(task: Pick<CalendarTaskItem, 'status'>) {
  return DONE.has(String(task.status ?? '').toLowerCase());
}

/** Board column when known (the real workflow state), otherwise the task status as a readable label. */
export function taskStatusText(task: { status?: string | null; columnLabel?: string | null }, localeCode?: string) {
  return task.columnLabel?.trim() || (task.status ? workflowStatusLabel(task.status, languageOf(localeCode)) : '—');
}

export function taskStatusTone(task: Pick<CalendarTaskItem, 'status'>) {
  const status = String(task.status ?? '').toLowerCase();
  if (DONE.has(status)) return 'success';
  if (status === 'review' || status === 'ready-to-deploy') return 'warning';
  if (status === 'in-progress' || status === 'inprogress') return 'info';
  return 'neutral';
}

function priorityText(priority: string | null | undefined, localeCode?: string) {
  if (!priority) return '';
  const key = `taskManagement.${priority.toLowerCase()}`;
  const label = translate(languageOf(localeCode), key);
  return label === key ? priority : label;
}

export function TaskPriority({
  priority,
  localeCode,
  compact = false,
}: {
  priority?: string | null;
  localeCode?: string;
  compact?: boolean;
}) {
  if (!priority) return null;
  const value = priority.toLowerCase();
  return (
    <span className="tr-priority cal-priority" data-priority={value}>
      <PriorityBars priority={value} size={12} />
      {compact ? null : priorityText(priority, localeCode)}
    </span>
  );
}

/** Days a task is past due (0 when due today or later, or already done). */
export function overdueDays(task: Pick<CalendarTaskItem, 'dueDate' | 'status'>, today = new Date()) {
  if (!task.dueDate || isTaskDone(task)) return 0;
  return Math.max(0, differenceInCalendarDays(startOfDay(today), startOfDay(parseISO(task.dueDate))));
}

export function isDueToday(task: Pick<CalendarTaskItem, 'dueDate' | 'status'>, today = new Date()) {
  return (
    Boolean(task.dueDate) &&
    !isTaskDone(task) &&
    differenceInCalendarDays(startOfDay(parseISO(task.dueDate!)), startOfDay(today)) === 0
  );
}

export function calendarTaskKey(task: { id: number; productId?: number | null }) {
  return taskKey(task.id, task.productId);
}

function initials(name?: string | null) {
  const parts = String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toLocaleUpperCase() || '?';
}

export function AssigneeChip({ name, unassignedLabel }: { name?: string | null; unassignedLabel: string }) {
  return name ? (
    <span className="cal-assignee" title={name}>
      <span className="cal-assignee-avatar" aria-hidden="true">
        {initials(name)}
      </span>
      <span className="cal-assignee-name">{name}</span>
    </span>
  ) : (
    <span className="cal-assignee" data-empty="true">
      <span className="tr-avatar-empty" aria-hidden="true" />
      <span className="cal-assignee-name">{unassignedLabel}</span>
    </span>
  );
}
