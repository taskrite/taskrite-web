import { dateFromSearch, filtersFromSearch, NO_FILTERS, searchWithFilters, tabFromSearch } from '../urlState';

const period = { start: new Date(2026, 10, 15), end: new Date(2026, 10, 21) };
const dates = 'start=2026-11-15&end=2026-11-21&week=2026-11-15';

it('reads the tab, and falls back to my time', () => {
  expect(tabFromSearch('?clockworkTab=team')).toBe('team');
  expect(tabFromSearch('?clockworkTab=unknown')).toBe('my-time');
});

it('ignores a category that does not exist', () => {
  expect(filtersFromSearch('?category=design&member=7&q=api&project=X')).toEqual({
    category: 'design',
    userId: '7',
    search: 'api',
    project: 'X',
  });
  expect(filtersFromSearch('?category=unknown')).toEqual(NO_FILTERS);
});

it('uses the fallback for a missing or unreadable date', () => {
  const fallback = new Date(2026, 0, 1);
  expect(dateFromSearch('?start=2026-11-15', 'start', fallback)).toEqual(new Date(2026, 10, 15));
  expect(dateFromSearch('?start=soon', 'start', fallback)).toBe(fallback);
});

it('writes only what differs from the defaults and keeps other parameters', () => {
  const filters = { ...NO_FILTERS, search: ' api ', category: 'design' as const };
  expect(searchWithFilters('?taskId=4&member=7', filters, period, period.start)).toBe(
    `?taskId=4&${dates}&q=api&category=design`,
  );
});

it('returns null when the URL already matches, so nothing is navigated', () => {
  expect(searchWithFilters(`?${dates}`, NO_FILTERS, period, period.start)).toBeNull();
});
