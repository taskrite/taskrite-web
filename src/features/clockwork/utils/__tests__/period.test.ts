import type { TimeEntry } from '../../types';
import { formatPickerDate } from '../dateTime';
import { previousPeriod, timeEntriesQuery, weekDaysFrom, withDateOnly } from '../period';

const keys = (period: { start: Date; end: Date }) => [formatPickerDate(period.start), formatPickerDate(period.end)];

it('ends the previous period on the day before the chosen one', () => {
  const tenDays = { start: new Date(2026, 10, 11), end: new Date(2026, 10, 20) };
  expect(keys(previousPeriod(tenDays))).toEqual(['2026-11-01', '2026-11-10']);

  // The default period: its end is the last moment of the last day.
  const week = { start: new Date(2026, 10, 16), end: new Date(2026, 10, 22, 23, 59, 59, 999) };
  expect(keys(previousPeriod(week))).toEqual(['2026-11-09', '2026-11-15']);

  const oneDay = { start: new Date(2026, 2, 1), end: new Date(2026, 2, 1) };
  expect(keys(previousPeriod(oneDay))).toEqual(['2026-02-28', '2026-02-28']);
});

it('asks for one person only when one is chosen', () => {
  const period = { start: new Date(2026, 10, 1), end: new Date(2026, 10, 30, 23, 59) };
  expect(timeEntriesQuery(3, period, null).toString()).toBe('productId=3&startDate=2026-11-01&endDate=2026-11-30');
  expect(timeEntriesQuery(3, period, 7).get('userId')).toBe('7');
});

it('lists seven days across a month boundary', () => {
  expect(weekDaysFrom(new Date(2026, 10, 29)).map(formatPickerDate)).toEqual([
    '2026-11-29',
    '2026-11-30',
    '2026-12-01',
    '2026-12-02',
    '2026-12-03',
    '2026-12-04',
    '2026-12-05',
  ]);
});

it('keeps the calendar day of a timestamp', () => {
  const [entry] = withDateOnly([{ id: 1, date: '2026-11-18T23:30:00' } as TimeEntry]);
  expect(entry).toEqual({ id: 1, date: '2026-11-18' });
});
