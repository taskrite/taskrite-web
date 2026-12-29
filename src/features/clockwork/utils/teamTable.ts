import type { TableSort } from '../hooks/useTableSort';
import type { ClockworkTeamAnalytics } from './model';
import { formatClock, percent } from './workload';

export type TeamMember = ClockworkTeamAnalytics['memberTotals'][number];
export type TeamSortKey = 'name' | 'hours' | 'delta' | 'utilization' | 'billable';
/** Columns the person can hide. */
export type OptionalColumn = 'role' | 'delta' | 'capacity' | 'billable' | 'worklogs' | 'mix' | 'top';
export const OPTIONAL_COLUMNS: OptionalColumn[] = ['role', 'delta', 'capacity', 'billable', 'worklogs', 'mix', 'top'];

export type UtilizationFilter = 'all' | 'under' | 'over';

/** Below this share of working-day capacity a member is flagged, as in the design. */
export const LOW_UTILIZATION = 60;

/** Without a capacity (no working day in the period) nobody is flagged. */
export function isUnderused(member: TeamMember, capacity: number) {
  return capacity > 0 && percent(member.hours, capacity) < LOW_UTILIZATION;
}

function matchesUtilization(member: TeamMember, filter: UtilizationFilter, capacity: number) {
  if (filter === 'all' || capacity <= 0) return true;
  return filter === 'under' ? isUnderused(member, capacity) : percent(member.hours, capacity) > 100;
}

/** Members that match the search and the utilization filter, sorted; equal figures are sorted by name. */
export function selectMembers(
  members: TeamMember[],
  options: {
    query: string;
    utilization: UtilizationFilter;
    sort: TableSort<TeamSortKey>;
    capacity: number;
    locale: string;
    roleOf: (member: TeamMember) => string;
    deltaOf: (member: TeamMember) => number;
  },
) {
  const { capacity, deltaOf, locale, roleOf, sort } = options;
  const term = options.query.trim().toLocaleLowerCase(locale);
  const figures: Record<Exclude<TeamSortKey, 'name'>, (member: TeamMember) => number> = {
    hours: member => member.hours,
    billable: member => percent(member.billableHours, member.hours),
    delta: deltaOf,
    utilization: member => percent(member.hours, capacity),
  };
  const byName = (a: TeamMember, b: TeamMember) => a.developer.localeCompare(b.developer, locale);
  const compare = (a: TeamMember, b: TeamMember) => {
    if (sort.key === 'name') return byName(a, b) * sort.dir;
    const figure = figures[sort.key];
    return (figure(a) - figure(b)) * sort.dir || byName(a, b);
  };
  return members
    .filter(member => !term || `${member.developer} ${roleOf(member)}`.toLocaleLowerCase(locale).includes(term))
    .filter(member => matchesUtilization(member, options.utilization, capacity))
    .sort(compare);
}

/** "+1:30", "−0:45", or "0:00" for less than half a minute. */
export function formatDelta(hours: number) {
  if (Math.abs(hours) < 1 / 120) return '0:00';
  return `${hours > 0 ? '+' : '−'}${formatClock(Math.abs(hours))}`;
}
