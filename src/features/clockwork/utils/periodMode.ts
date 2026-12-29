import type { SprintItem } from '@/features/task-management/api/taskData';
import type { WorkPeriod } from '../types';
import { endOfLocaleWeek, extractDateOnly, formatPickerDate, parsePickerDate, startOfLocaleWeek } from './dateTime';
import { isoWeekNumber } from './workload';

export type ClockworkPeriodMode = 'week' | 'sprint' | 'month' | 'custom';
export type DatedSprint = SprintItem & WorkPeriod;

const DAY_MS = 86_400_000;

const sameDay = (left: Date, right: Date) => formatPickerDate(left) === formatPickerDate(right);
export const samePeriod = (left: WorkPeriod, right: WorkPeriod) =>
  sameDay(left.start, right.start) && sameDay(left.end, right.end);

/** The week around a date, or the one `offset` weeks away. */
export function weekPeriod(date: Date, locale: string, offset = 0): WorkPeriod {
  const day = new Date(date);
  day.setDate(day.getDate() + offset * 7);
  return { start: startOfLocaleWeek(day, locale), end: endOfLocaleWeek(day, locale) };
}

/** The month of a date, or the one `offset` months away. */
export function monthPeriod(date: Date, offset = 0): WorkPeriod {
  return {
    start: new Date(date.getFullYear(), date.getMonth() + offset, 1),
    end: new Date(date.getFullYear(), date.getMonth() + offset + 1, 0),
  };
}

/** What a pair of dates looks like. Sprints cannot be recognised by their dates. */
export function detectMode(period: WorkPeriod, locale: string): ClockworkPeriodMode {
  if (samePeriod(period, weekPeriod(period.start, locale))) return 'week';
  if (samePeriod(period, monthPeriod(period.start))) return 'month';
  return 'custom';
}

/** ISO week number for a week that starts on Sunday or Monday: decided by a day in the middle of it. */
export function weekNumberOf(weekStart: Date) {
  return isoWeekNumber(new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + 3));
}

/** Sprints that can be used as a period, newest first. */
export function datedSprints(sprints: SprintItem[]): DatedSprint[] {
  return sprints
    .flatMap(sprint => {
      const start = parsePickerDate(extractDateOnly(sprint.startDate));
      const end = parsePickerDate(extractDateOnly(sprint.endDate));
      return !sprint.isBacklog && sprint.status !== 'cancelled' && start && end ? [{ ...sprint, start, end }] : [];
    })
    .sort((a, b) => b.start.getTime() - a.start.getTime());
}

/** The active sprint, else the one that covers today, else the newest. */
export function currentSprint(sprints: DatedSprint[], today: Date): DatedSprint | undefined {
  return (
    sprints.find(sprint => sprint.status === 'active') ??
    sprints.find(sprint => sprint.start <= today && today <= sprint.end) ??
    sprints[0]
  );
}

export function sprintProgress(sprint: WorkPeriod, today: Date) {
  const daysUntil = (date: Date) => (date.getTime() - sprint.start.getTime()) / DAY_MS;
  const total = Math.round(daysUntil(sprint.end)) + 1;
  const elapsed = Math.min(total, Math.max(0, Math.floor(daysUntil(today)) + 1));
  return { total, elapsed, done: today > sprint.end };
}
