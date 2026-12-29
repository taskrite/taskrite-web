import {
  calculateHours,
  extractDateOnly,
  formatDurationFromHours,
  formatDurationFromSeconds,
  formatTime,
  startOfLocaleWeek,
} from '../dateTime';

describe('clockwork date and duration utilities', () => {
  it('formats second, minute, and hour durations without ambiguous units', () => {
    expect(formatDurationFromSeconds(1)).toBe('1s');
    expect(formatDurationFromSeconds(45)).toBe('45s');
    expect(formatDurationFromSeconds(90)).toBe('1m 30s');
    expect(formatDurationFromHours(1)).toBe('1h');
    expect(formatDurationFromHours(1.5)).toBe('1h 30m');
    expect(formatTime(8.25)).toBe('8h 15m');
  });

  it('does not round sub-minute hour values down to zero', () => {
    expect(formatDurationFromHours(1 / 3600)).toBe('1s');
    expect(formatDurationFromHours(45 / 3600)).toBe('45s');
  });

  it('uses locale-aware week starts for supported locales', () => {
    const saturday = new Date(2026, 9, 3);
    expect(startOfLocaleWeek(saturday, 'en-US').getDay()).toBe(0);
    expect(startOfLocaleWeek(saturday, 'tr').getDay()).toBe(1);
  });

  it.each([
    ['12:00', '12:00', 0],
    ['17:00', '16:30', -0.5],
    ['23:30', '00:30', -23],
    ['00:00', '23:59', 1439 / 60],
    ['01:30', '03:30', 2],
  ])('keeps %s–%s as clock times on the selected date', (start, end, expected) => {
    expect(calculateHours(start, end)).toBe(expected);
  });

  it('keeps the supplied worklog date when the timestamp has a timezone offset', () => {
    expect(extractDateOnly('2026-03-29T00:15:00+03:00')).toBe('2026-03-29');
  });
});
