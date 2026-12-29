import { buildCalendarCopy } from '../copy';
import { formatCalendarDate, formatCalendarDateTime, formatCalendarRangeLabel } from '../dateLabels';

const copy = buildCalendarCopy('en');
const wednesday = new Date(2026, 10, 18);

it('returns no text for a value that is not a date', () => {
  expect(formatCalendarDate('nonsense', copy, { day: 'numeric' })).toBe('');
  expect(formatCalendarDateTime(null, copy)).toBe('-');
});

it('names the period of each view', () => {
  expect(formatCalendarRangeLabel(wednesday, 'month', copy)).toBe('November 2026');
  expect(formatCalendarRangeLabel(wednesday, 'day', copy)).toContain('Wednesday');

  const week = formatCalendarRangeLabel(wednesday, 'week', copy);
  expect(week).toContain('16');
  expect(week).toContain('22');

  const agenda = formatCalendarRangeLabel(wednesday, 'agenda', copy);
  expect(agenda).toContain('18');
  expect(agenda).toContain('Dec');
});
