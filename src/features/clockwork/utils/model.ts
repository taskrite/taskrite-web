import { extractDateOnly, formatPickerDate, parsePickerDate } from './dateTime';
import type { TimeEntry, WorkCategory } from '../types';
import type { ClockworkUserFilterOption } from './presentation';
import { normalizeProductRole } from '@/config/productRoles';

export type ClockworkDayGroup = {
  date: string;
  entries: TimeEntry[];
  totalHours: number;
};

export type ClockworkTimesheetCell = {
  date: string;
  hours: number;
  entries: TimeEntry[];
};

export type ClockworkTimesheetRow = {
  key: string;
  developer: string;
  developerId?: number;
  roleName?: string;
  avatarUrl?: string | null;
  cells: ClockworkTimesheetCell[];
  totalHours: number;
  entries: TimeEntry[];
};

export type ClockworkTimesheetSelection = {
  developer: string;
  developerId?: number;
  date: string;
  entries: TimeEntry[];
};

export type ClockworkTeamAnalytics = {
  totalHours: number;
  billableHours: number;
  nonBillableHours: number;
  activeContributors: number;
  averageHoursPerContributor: number;
  worklogCount: number;
  projectTotals: Array<{ project: string; hours: number; count: number }>;
  categoryTotals: Array<{ category: WorkCategory; hours: number; count: number }>;
  trend: Array<{ date: string; hours: number; count: number }>;
  memberTotals: Array<{
    developer: string;
    developerId?: number;
    hours: number;
    billableHours: number;
    nonBillableHours: number;
    worklogCount: number;
    projects: Array<{ project: string; hours: number }>;
    categories: Array<{ category: WorkCategory; hours: number }>;
  }>;
};

export type ClockworkTrendPoint = {
  date: string;
  label: string;
  hours: number;
  count: number;
};

export function getClockworkEntryMinutes(time?: string) {
  const [hours, minutes] = (time || '00:00').split(':').map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return 0;
  return hours * 60 + minutes;
}

export function isBillableCategory(category: WorkCategory) {
  return category !== 'meeting' && category !== 'documentation';
}

/** What the server recorded, or the default of the category for worklogs without it. */
export function isClockworkBillable(entry: TimeEntry) {
  return typeof entry.billable === 'boolean' ? entry.billable : isBillableCategory(entry.category);
}

export function filterClockworkEntries(
  entries: TimeEntry[],
  options: {
    search?: string;
    category?: WorkCategory | 'all';
    userId?: number | null;
    project?: string;
    members?: ClockworkUserFilterOption[];
  },
) {
  const term = options.search?.trim().toLowerCase() ?? '';
  const memberNames = new Map(options.members?.map(member => [member.userId, member.name.toLowerCase()]));
  return entries.filter(entry => {
    const matchesSearch =
      term.length === 0 ||
      entry.task.toLowerCase().includes(term) ||
      entry.project.toLowerCase().includes(term) ||
      (entry.notes ?? '').toLowerCase().includes(term) ||
      (entry.developer ?? '').toLowerCase().includes(term) ||
      (entry.developerId != null && (memberNames.get(entry.developerId)?.includes(term) ?? false));
    const matchesCategory = !options.category || options.category === 'all' || entry.category === options.category;
    const matchesUser = !options.userId || entry.developerId === options.userId;
    const matchesProject = !options.project || options.project === 'all' || entry.project === options.project;
    return matchesSearch && matchesCategory && matchesUser && matchesProject;
  });
}

export function buildDailyWorklogGroups(entries: TimeEntry[]): ClockworkDayGroup[] {
  const map = new Map<string, TimeEntry[]>();
  entries.forEach(entry => {
    const date = extractDateOnly(entry.date);
    if (!date) return;
    const next = map.get(date) ?? [];
    next.push(entry);
    map.set(date, next);
  });

  return Array.from(map.entries())
    .map(([date, dayEntries]) => ({
      date,
      entries: [...dayEntries].sort(
        (a, b) => getClockworkEntryMinutes(a.startTime) - getClockworkEntryMinutes(b.startTime),
      ),
      totalHours: dayEntries.reduce((sum, entry) => sum + entry.hours, 0),
    }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function isTimesheetMember(member: ClockworkUserFilterOption) {
  const role = normalizeProductRole(member.roleName);
  return role !== 'CTO' && role !== 'Other';
}

export function buildTimesheetModel(
  entries: TimeEntry[],
  weekDays: Date[],
  members?: ClockworkUserFilterOption[],
  options: { userId?: number | null; search?: string } = {},
): ClockworkTimesheetRow[] {
  const dayKeys = weekDays.map(formatPickerDate);
  const rows = new Map<string, ClockworkTimesheetRow>();
  const makeRow = (
    key: string,
    developer: string,
    developerId?: number,
    roleName?: string,
    avatarUrl?: string | null,
  ): ClockworkTimesheetRow => ({
    key,
    developer,
    developerId,
    roleName,
    avatarUrl,
    cells: dayKeys.map(date => ({ date, hours: 0, entries: [] })),
    totalHours: 0,
    entries: [],
  });
  if (members)
    for (const member of members) {
      if (!isTimesheetMember(member) || (options.userId && options.userId !== member.userId)) continue;
      rows.set(
        `user:${member.userId}`,
        makeRow(
          `user:${member.userId}`,
          member.name,
          member.userId,
          member.roleName,
          member.avatarUrl ?? member.profileImageUrl,
        ),
      );
    }

  entries.forEach(entry => {
    const date = extractDateOnly(entry.date);
    const dayIndex = dayKeys.indexOf(date);
    if (dayIndex < 0) return;

    const key = entry.developerId ? `user:${entry.developerId}` : `name:${entry.developer}`;
    if (members && !rows.has(key)) return;
    const row = rows.get(key) ?? makeRow(key, entry.developer, entry.developerId);

    row.cells[dayIndex].hours += entry.hours;
    row.cells[dayIndex].entries.push(entry);
    row.totalHours += entry.hours;
    row.entries.push(entry);
    rows.set(key, row);
  });

  const term = options.search?.trim().toLowerCase() ?? '';
  return Array.from(rows.values())
    .filter(row => !term || row.developer.toLowerCase().includes(term) || row.entries.length > 0)
    .map(row => ({
      ...row,
      cells: row.cells.map(cell => ({
        ...cell,
        entries: [...cell.entries].sort(
          (a, b) => getClockworkEntryMinutes(a.startTime) - getClockworkEntryMinutes(b.startTime),
        ),
      })),
    }))
    .sort((a, b) => b.totalHours - a.totalHours || a.developer.localeCompare(b.developer));
}

/** Identifies a person across worklogs; older worklogs only carry a name. */
export function memberKey(person: { developerId?: number; developer?: string }) {
  return String(person.developerId ?? person.developer ?? 'Unknown');
}

export function buildTeamAnalytics(entries: TimeEntry[]): ClockworkTeamAnalytics {
  const projectTotals = new Map<string, { project: string; hours: number; count: number }>();
  const categoryTotals = new Map<WorkCategory, { category: WorkCategory; hours: number; count: number }>();
  const trend = new Map<string, { date: string; hours: number; count: number }>();
  const members = new Map<string, ClockworkTeamAnalytics['memberTotals'][number]>();

  let totalHours = 0;
  let billableHours = 0;

  entries.forEach(entry => {
    const hours = Number.isFinite(entry.hours) ? entry.hours : 0;
    const date = extractDateOnly(entry.date);
    const billable = isClockworkBillable(entry);
    totalHours += hours;
    if (billable) billableHours += hours;

    const project = entry.project || 'Unassigned';
    const projectValue = projectTotals.get(project) ?? { project, hours: 0, count: 0 };
    projectValue.hours += hours;
    projectValue.count += 1;
    projectTotals.set(project, projectValue);

    const categoryValue = categoryTotals.get(entry.category) ?? { category: entry.category, hours: 0, count: 0 };
    categoryValue.hours += hours;
    categoryValue.count += 1;
    categoryTotals.set(entry.category, categoryValue);

    if (date) {
      const trendValue = trend.get(date) ?? { date, hours: 0, count: 0 };
      trendValue.hours += hours;
      trendValue.count += 1;
      trend.set(date, trendValue);
    }

    const key = memberKey(entry);
    const member = members.get(key) ?? {
      developer: entry.developer || 'Unknown',
      developerId: entry.developerId,
      hours: 0,
      billableHours: 0,
      nonBillableHours: 0,
      worklogCount: 0,
      projects: [],
      categories: [],
    };
    member.hours += hours;
    member.billableHours += billable ? hours : 0;
    member.nonBillableHours += billable ? 0 : hours;
    member.worklogCount += 1;
    const existingProject = member.projects.find(item => item.project === project);
    if (existingProject) existingProject.hours += hours;
    else member.projects.push({ project, hours });
    const existingCategory = member.categories.find(item => item.category === entry.category);
    if (existingCategory) existingCategory.hours += hours;
    else member.categories.push({ category: entry.category, hours });
    members.set(key, member);
  });

  const sortedDates = Array.from(trend.values()).sort((a, b) => {
    const left = parsePickerDate(a.date)?.getTime() ?? 0;
    const right = parsePickerDate(b.date)?.getTime() ?? 0;
    return left - right;
  });

  const memberTotals = Array.from(members.values())
    .map(member => ({
      ...member,
      projects: member.projects.sort((a, b) => b.hours - a.hours),
    }))
    .sort((a, b) => b.hours - a.hours);

  return {
    totalHours,
    billableHours,
    nonBillableHours: totalHours - billableHours,
    activeContributors: memberTotals.length,
    averageHoursPerContributor: memberTotals.length > 0 ? totalHours / memberTotals.length : 0,
    worklogCount: entries.length,
    projectTotals: Array.from(projectTotals.values()).sort((a, b) => b.hours - a.hours),
    categoryTotals: Array.from(categoryTotals.values()).sort((a, b) => b.hours - a.hours),
    trend: sortedDates,
    memberTotals,
  };
}

function addDays(date: Date, days: number) {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);
  return next;
}

function monthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function weekKey(date: Date) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = start.getDay();
  start.setDate(start.getDate() - day);
  return formatPickerDate(start);
}

export function buildContinuousTrend(entries: TimeEntry[], startDate: Date, endDate: Date): ClockworkTrendPoint[] {
  const start = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
  const end = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());
  if (end.getTime() < start.getTime()) return [];

  const daySpan = Math.floor((end.getTime() - start.getTime()) / 86400000) + 1;
  const bucketMode = daySpan > 90 ? 'month' : daySpan > 31 ? 'week' : 'day';
  const buckets = new Map<string, ClockworkTrendPoint>();

  if (bucketMode === 'day') {
    for (let index = 0; index < daySpan; index += 1) {
      const date = addDays(start, index);
      const key = formatPickerDate(date);
      buckets.set(key, { date: key, label: key.slice(5), hours: 0, count: 0 });
    }
  } else if (bucketMode === 'week') {
    for (let cursor = new Date(start); cursor.getTime() <= end.getTime(); cursor = addDays(cursor, 7)) {
      const key = weekKey(cursor);
      buckets.set(key, { date: key, label: `Wk ${key.slice(5)}`, hours: 0, count: 0 });
    }
  } else {
    for (
      let cursor = new Date(start.getFullYear(), start.getMonth(), 1);
      cursor.getTime() <= end.getTime();
      cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1)
    ) {
      const key = monthKey(cursor);
      buckets.set(key, { date: key, label: key, hours: 0, count: 0 });
    }
  }

  entries.forEach(entry => {
    const parsed = parsePickerDate(extractDateOnly(entry.date));
    if (!parsed || parsed.getTime() < start.getTime() || parsed.getTime() > end.getTime()) return;
    const key =
      bucketMode === 'month' ? monthKey(parsed) : bucketMode === 'week' ? weekKey(parsed) : formatPickerDate(parsed);
    const bucket = buckets.get(key);
    if (!bucket) return;
    bucket.hours += Number.isFinite(entry.hours) ? entry.hours : 0;
    bucket.count += 1;
  });

  return Array.from(buckets.values());
}
