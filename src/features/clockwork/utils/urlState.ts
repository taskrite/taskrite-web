import type { ClockworkTab, WorkCategory, WorkPeriod } from '../types';
import { formatPickerDate, parsePickerDate } from './dateTime';
import { CLOCKWORK_CATEGORIES } from './presentation';

export const ALL = 'all';

export type ClockworkFilters = {
  search: string;
  category: WorkCategory | typeof ALL;
  /** User id as text, or "all". */
  userId: string;
  project: string;
};

export const NO_FILTERS: ClockworkFilters = { search: '', category: ALL, userId: ALL, project: ALL };

export function tabFromSearch(search: string): ClockworkTab {
  const tab = new URLSearchParams(search).get('clockworkTab');
  return tab === 'timesheets' || tab === 'team' ? tab : 'my-time';
}

export function filtersFromSearch(search: string): ClockworkFilters {
  const params = new URLSearchParams(search);
  const category = params.get('category');
  return {
    search: params.get('q') ?? NO_FILTERS.search,
    category: CLOCKWORK_CATEGORIES.find(value => value === category) ?? NO_FILTERS.category,
    userId: params.get('member') ?? NO_FILTERS.userId,
    project: params.get('project') ?? NO_FILTERS.project,
  };
}

export function dateFromSearch(search: string, key: 'start' | 'end' | 'week', fallback: Date) {
  return parsePickerDate(new URLSearchParams(search).get(key)) ?? fallback;
}

/** The search string that describes the filters, or null when the current one already does. */
export function searchWithFilters(search: string, filters: ClockworkFilters, period: WorkPeriod, weekAnchor: Date) {
  const params = new URLSearchParams(search);
  let changed = false;
  const write = (key: string, value: string, defaultValue?: string) => {
    if (!value || value === defaultValue) {
      if (!params.has(key)) return;
      params.delete(key);
    } else {
      if (params.get(key) === value) return;
      params.set(key, value);
    }
    changed = true;
  };

  write('start', formatPickerDate(period.start));
  write('end', formatPickerDate(period.end));
  write('week', formatPickerDate(weekAnchor));
  write('q', filters.search.trim());
  write('project', filters.project, ALL);
  write('category', filters.category, ALL);
  write('member', filters.userId, ALL);

  if (!changed) return null;
  const next = params.toString();
  return next ? `?${next}` : '';
}
