import { formatMessageDayLabel, formatRelativeLastSeen, isSameCalendarDay } from '../dateFormatting';

describe('group chat date formatting helpers', () => {
  const now = new Date('2026-09-11T12:00:00.000Z');

  it('compares calendar days', () => {
    expect(isSameCalendarDay(new Date(2026, 8, 11, 0, 5), new Date(2026, 8, 11, 23, 55))).toBe(true);
    expect(isSameCalendarDay('2026-09-09T12:00:00.000Z', now)).toBe(false);
  });

  it('starts a new day at midnight on the device for day dividers and relative labels', () => {
    const afterMidnight = new Date(2026, 10, 5, 0, 30);
    const beforeMidnight = new Date(2026, 10, 4, 23, 59).toISOString();
    expect(isSameCalendarDay(new Date(2026, 10, 5, 0, 15), afterMidnight)).toBe(true);
    expect(isSameCalendarDay(beforeMidnight, afterMidnight)).toBe(false);
    expect(formatMessageDayLabel(beforeMidnight, 'en', afterMidnight)).toBe('Yesterday');
    expect(isSameCalendarDay('invalid', 'invalid')).toBe(false);
  });

  it('formats message day labels for relative days', () => {
    expect(formatMessageDayLabel('2026-09-11T09:00:00.000Z', 'tr', now)).toBe('Bugün');
    expect(formatMessageDayLabel('2026-09-10T09:00:00.000Z', 'en', now)).toBe('Yesterday');
  });

  it('formats relative last seen labels', () => {
    expect(formatRelativeLastSeen(new Date('2026-09-11T11:59:45.000Z'), 'en', now)).toBe('Active just now');
    expect(formatRelativeLastSeen(new Date('2026-09-11T11:45:00.000Z'), 'tr', now)).toBe('15 dk önce aktifti');
    expect(formatRelativeLastSeen(new Date('2026-09-11T09:00:00.000Z'), 'en', now)).toBe('Active 3 hr ago');
    expect(formatRelativeLastSeen(new Date('2026-09-09T12:00:00.000Z'), 'tr', now)).toBe('2 gün önce aktifti');
  });
});
