import {
  calendarDay,
  formatBusinessDateTime,
  formatCalendarDay,
  formatDay,
  localDayKey,
  parseBusinessTimestamp,
} from '../businessTime';

describe('localized business timestamp display', () => {
  test('uses Turkish UI formatting and the requested user zone without changing legacy parsing', () => {
    expect(formatBusinessDateTime('2026-11-04T20:38:00Z', 'tr', 'Europe/Istanbul')).toBe('04.11.2026 23:38');
    expect(formatBusinessDateTime('2026-11-04 23:38:00', 'tr', 'Europe/Istanbul')).toBe('04.11.2026 23:38');
    expect(formatBusinessDateTime('2026-11-04 23:38:00', 'tr', 'America/New_York')).toBe('04.11.2026 15:38');
  });

  test('uses English UI formatting independent of browser language', () => {
    expect(formatBusinessDateTime('2026-11-04T20:38:00Z', 'en', 'Europe/Istanbul')).toBe('11/04/2026, 11:38 PM');
  });

  test('handles invalid values and shows future deadlines as dates', () => {
    expect(formatBusinessDateTime('invalid', 'tr')).toBe('—');
    expect(formatBusinessDateTime('2099-01-01T00:00:00Z', 'tr', 'Europe/Istanbul')).toBe('01.01.2099 03:00');
  });
});

describe('stored timestamps', () => {
  test('legacy SQL and ISO timestamps identify the same instant', () => {
    const expected = Date.parse('2026-11-04T09:00:00Z');
    for (const value of [
      '2026-11-04 12:00:00',
      '2026-11-04T12:00:00',
      '2026-11-04T12:00:00+03:00',
      '2026-11-04T09:00:00Z',
    ]) {
      expect(parseBusinessTimestamp(value).getTime()).toBe(expected);
    }
  });

  test('preserves an explicit foreign offset', () => {
    expect(parseBusinessTimestamp('2026-11-04T01:00:00-08:00').getTime()).toBe(Date.parse('2026-11-04T09:00:00Z'));
  });

  test('new messages have zero elapsed time, with no 11-hour adjustment', () => {
    const now = Date.parse('2026-11-04T09:00:00Z');
    expect(now - parseBusinessTimestamp('2026-11-04 12:00:00').getTime()).toBe(0);
  });

  test('the day of a moment changes at midnight on the device', () => {
    expect(localDayKey(new Date(2026, 10, 4, 23, 59))).toBe('2026-11-04');
    expect(localDayKey(new Date(2026, 10, 5, 0, 0).toISOString())).toBe('2026-11-05');
  });

  test('a calendar date is the same day in every time zone', () => {
    for (const value of ['2026-11-04', '2026-11-04T00:00:00']) {
      expect(calendarDay(value)).toBe('2026-11-04');
      expect(formatCalendarDay(value, 'en-US')).toBe('Nov 4, 2026');
    }
    expect(formatDay('2026-11-04', 'en-US')).toBe('Nov 4, 2026');
    expect(formatDay(new Date(2026, 10, 4, 0, 1).toISOString(), 'en-US')).toBe('Nov 4, 2026');
    expect(formatDay(new Date(2026, 10, 4, 23, 59).toISOString(), 'en-US')).toBe('Nov 4, 2026');
  });

  test('invalid timestamps remain invalid', () => {
    expect(Number.isNaN(parseBusinessTimestamp('invalid').getTime())).toBe(true);
    expect(Number.isNaN(parseBusinessTimestamp(undefined as any).getTime())).toBe(true);
    expect(localDayKey('invalid')).toBe('');
    expect(calendarDay('invalid')).toBe('');
    expect(formatCalendarDay(undefined, 'en-US')).toBe('—');
    expect(formatDay('invalid', 'en-US')).toBe('invalid');
  });
});
