import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { WorkPeriod } from '../types';
import { endOfLocaleWeek, startOfLocaleWeek } from '../utils/dateTime';
import { weekDaysFrom } from '../utils/period';
import {
  ALL,
  dateFromSearch,
  filtersFromSearch,
  NO_FILTERS,
  searchWithFilters,
  type ClockworkFilters,
} from '../utils/urlState';

const weekOf = (date: Date, locale: string): WorkPeriod => {
  const start = startOfLocaleWeek(date, locale);
  return { start, end: endOfLocaleWeek(start, locale) };
};

/**
 * Filters and dates of the page, started from the URL and written back to it. Timesheets always show one week
 * (`week`); the other tabs show `period`. Moving the timesheet week moves the period along.
 */
export function useClockworkFilters(locale: string, productId: number | null) {
  const location = useLocation();
  const navigate = useNavigate();
  const [filters, setFilters] = React.useState<ClockworkFilters>(() => filtersFromSearch(location.search));
  const [period, setPeriod] = React.useState<WorkPeriod>(() => {
    const thisWeek = weekOf(new Date(), locale);
    return {
      start: dateFromSearch(location.search, 'start', thisWeek.start),
      end: dateFromSearch(location.search, 'end', thisWeek.end),
    };
  });
  const [weekAnchor, setWeekAnchor] = React.useState<Date>(() =>
    dateFromSearch(location.search, 'week', startOfLocaleWeek(new Date(), locale)),
  );
  const week = React.useMemo(() => weekOf(weekAnchor, locale), [locale, weekAnchor]);
  const weekDays = React.useMemo(() => weekDaysFrom(week.start), [week]);

  const setFilter = React.useCallback(
    <Key extends keyof ClockworkFilters>(key: Key, value: ClockworkFilters[Key]) =>
      setFilters(current => (current[key] === value ? current : { ...current, [key]: value })),
    [],
  );

  const selectedUserId = React.useMemo(() => {
    if (filters.userId === ALL) return null;
    const value = Number(filters.userId);
    return Number.isFinite(value) && value > 0 ? value : null;
  }, [filters.userId]);

  // Without a product there are no members to choose from.
  React.useEffect(() => {
    if (!productId) setFilter('userId', ALL);
  }, [productId, setFilter]);

  React.useEffect(() => {
    const search = searchWithFilters(location.search, filters, period, weekAnchor);
    if (search !== null) navigate({ pathname: location.pathname, search }, { replace: true });
  }, [filters, location.pathname, location.search, navigate, period, weekAnchor]);

  // Picking the dates that are already shown must not load them again.
  const showPeriod = (start: Date, end: Date) =>
    setPeriod(current => (current.start === start && current.end === end ? current : { start, end }));
  const showWeek = (next: WorkPeriod) => {
    setWeekAnchor(next.start);
    setPeriod(next);
  };
  const showCurrentWeek = () => showWeek(weekOf(new Date(), locale));
  const shiftWeek = (direction: -1 | 1) => {
    const start = new Date(week.start);
    start.setDate(start.getDate() + direction * 7);
    showWeek({ start, end: endOfLocaleWeek(start, locale) });
  };

  return {
    filters,
    setFilter,
    clearFilters: () => setFilters(NO_FILTERS),
    hasActiveFilters:
      filters.search.trim() !== '' || filters.category !== ALL || filters.userId !== ALL || filters.project !== ALL,
    selectedUserId,
    period,
    showPeriod,
    /** Back to this week, without moving the timesheet week. */
    resetPeriod: () => setPeriod(weekOf(new Date(), locale)),
    week,
    weekDays,
    showCurrentWeek,
    shiftWeek,
  };
}
