import type { CalendarFilter, CalendarViewMode } from '../types';
import { codeLabel, type CalendarCopy } from './copy';

/** Which calendars are on screen; the same names are used by the calendar endpoints. */
export type CalendarSources = {
  includeMyEvents: boolean;
  includeAssignedTasks: boolean;
  includeDepartmentEvents: boolean;
};
export type CalendarSourceKey = keyof CalendarSources;

export type PlannerFilters = CalendarSources & {
  search: string;
  status: string;
  priority: string;
  eventType: string;
};
export type PlannerFilterKey = keyof PlannerFilters;
export type FilterChip = { key: PlannerFilterKey; label: string };

export const NO_FILTERS: PlannerFilters = {
  search: '',
  status: '',
  priority: '',
  eventType: '',
  includeMyEvents: true,
  includeAssignedTasks: true,
  includeDepartmentEvents: true,
};

type TextFilterKey = Exclude<PlannerFilterKey, CalendarSourceKey>;

const TEXT_PARAMS: Array<[TextFilterKey, string]> = [
  ['search', 'search'],
  ['status', 'status'],
  ['priority', 'priority'],
  ['eventType', 'type'],
];
/** Sources are on by default, so the URL only names the ones that are switched off. */
const SOURCE_PARAMS: Array<[CalendarSourceKey, string]> = [
  ['includeMyEvents', 'my'],
  ['includeAssignedTasks', 'assigned'],
  ['includeDepartmentEvents', 'department'],
];
const SOURCE_OFF = '0';

export function readPlannerFilters(params: URLSearchParams): PlannerFilters {
  const filters = { ...NO_FILTERS };
  for (const [key, param] of TEXT_PARAMS) filters[key] = params.get(param) ?? '';
  for (const [key, param] of SOURCE_PARAMS) filters[key] = params.get(param) !== SOURCE_OFF;
  return filters;
}

export function writePlannerFilters(params: URLSearchParams, filters: PlannerFilters) {
  for (const [key, param] of TEXT_PARAMS) {
    if (filters[key]) params.set(param, filters[key]);
    else params.delete(param);
  }
  for (const [key, param] of SOURCE_PARAMS) {
    if (filters[key]) params.delete(param);
    else params.set(param, SOURCE_OFF);
  }
}

export function toCalendarFilter(
  productId: number,
  range: { start: Date; end: Date },
  filters: PlannerFilters,
  view: CalendarViewMode,
): CalendarFilter {
  return {
    productId,
    startDate: range.start.toISOString(),
    endDate: range.end.toISOString(),
    includeMyEvents: filters.includeMyEvents,
    includeAssignedTasks: filters.includeAssignedTasks,
    includeDepartmentEvents: filters.includeDepartmentEvents,
    search: filters.search || undefined,
    priorities: filters.priority ? [filters.priority] : [],
    statuses: filters.status ? [filters.status] : [],
    eventTypes: filters.eventType ? [filters.eventType] : [],
    view,
  };
}

/** One removable chip per filter that hides something. */
export function buildFilterChips(filters: PlannerFilters, copy: CalendarCopy): FilterChip[] {
  const chips: FilterChip[] = [];
  if (filters.search) chips.push({ key: 'search', label: `${copy.searchFilterLabel}: ${filters.search}` });
  for (const key of ['status', 'priority', 'eventType'] as const) {
    if (filters[key]) chips.push({ key, label: `${copy[key]}: ${codeLabel(copy, key, filters[key])}` });
  }
  if (!filters.includeMyEvents) chips.push({ key: 'includeMyEvents', label: copy.myEvents });
  if (!filters.includeAssignedTasks) chips.push({ key: 'includeAssignedTasks', label: copy.assignedTasks });
  if (!filters.includeDepartmentEvents) chips.push({ key: 'includeDepartmentEvents', label: copy.departmentEvents });
  return chips;
}
