import type { PeriodTotals, TimeEntry, WorkCategory } from '../types';
import { extractDateOnly, formatPickerDate } from './dateTime';
import { isClockworkBillable, isTimesheetMember, memberKey, type ClockworkDayGroup } from './model';
import type { ClockworkUserFilterOption } from './presentation';

export type RecentTaskChoice = { title: string; taskId?: number };

export function sumHours(entries: Array<{ hours: number }>) {
  return entries.reduce((sum, entry) => sum + entry.hours, 0);
}

export function sumBillableHours(entries: TimeEntry[]) {
  return entries.reduce((sum, entry) => sum + (isClockworkBillable(entry) ? entry.hours : 0), 0);
}

export function periodTotals(entries: TimeEntry[]): PeriodTotals {
  return { hours: sumHours(entries), billableHours: sumBillableHours(entries) };
}

export function entriesOn(entries: TimeEntry[], dateKey: string) {
  return entries.filter(entry => extractDateOnly(entry.date) === dateKey);
}

/** Categories with logged time, the largest first. */
export function hoursPerCategory(entries: TimeEntry[]) {
  const totals = new Map<WorkCategory, number>();
  entries.forEach(entry => totals.set(entry.category, (totals.get(entry.category) ?? 0) + entry.hours));
  return Array.from(totals.entries()).sort((a, b) => b[1] - a[1]);
}

/** Hours per person, by the same key as the member rows of the team analytics. */
export function hoursPerMember(entries: TimeEntry[]) {
  const totals = new Map<string, number>();
  entries.forEach(entry => totals.set(memberKey(entry), (totals.get(memberKey(entry)) ?? 0) + entry.hours));
  return totals;
}

/** The first `limit` worklogs, still grouped by day. Day totals keep counting the whole day. */
export function limitDayGroups(groups: ClockworkDayGroup[], limit: number): ClockworkDayGroup[] {
  let remaining = limit;
  return groups.flatMap(group => {
    if (remaining <= 0) return [];
    const entries = group.entries.slice(0, remaining);
    remaining -= entries.length;
    return [{ ...group, entries }];
  });
}

/**
 * Timesheets leave out CTO / "other" roles by design. This counts their worklogs of the week, so the page can say
 * so instead of silently showing lower totals.
 */
export function countHiddenRoleWorklogs(entries: TimeEntry[], members: ClockworkUserFilterOption[], weekDays: Date[]) {
  const hiddenIds = new Set(members.filter(member => !isTimesheetMember(member)).map(member => member.userId));
  if (hiddenIds.size === 0) return 0;
  const weekKeys = new Set(weekDays.map(formatPickerDate));
  return entries.filter(
    entry => entry.developerId != null && hiddenIds.has(entry.developerId) && weekKeys.has(extractDateOnly(entry.date)),
  ).length;
}

export function recentTaskTitles(entries: TimeEntry[], count = 8) {
  return Array.from(new Set(entries.map(entry => entry.task).filter(Boolean))).slice(0, count);
}

/** Quick picks under the task field: the latest distinct tasks of the person logging time, newest first. */
export function recentTaskChoices(entries: TimeEntry[], userId?: number, count = 3): RecentTaskChoice[] {
  const seen = new Set<string>();
  const startedAt = (entry: TimeEntry) => `${extractDateOnly(entry.date)} ${entry.startTime ?? ''}`;
  return entries
    .filter(entry => entry.task && (!userId || entry.developerId == null || entry.developerId === userId))
    .sort((a, b) => startedAt(b).localeCompare(startedAt(a)))
    .filter(entry => {
      const key = entry.taskId ? `id:${entry.taskId}` : `t:${entry.task}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, count)
    .map(entry => ({ title: entry.task, taskId: entry.taskId ?? undefined }));
}
