import { formatMessageDayLabel, formatRelativeLastSeen, isSameCalendarDay } from '../dateFormatting';

describe('group chat date formatting helpers', () => {
  const now = new Date('2026-09-11T12:00:00.000Z');

  it('compares calendar days', () => {
    expect(isSameCalendarDay('2026-09-11T01:00:00.000Z', now)).toBe(true);
    expect(isSameCalendarDay('2026-09-09T12:00:00.000Z', now)).toBe(false);
  });

  it('uses Turkey midnight for day dividers and relative labels', () => {
    const midnight = new Date('2026-11-04T21:30:00Z');
    expect(isSameCalendarDay('2026-11-05T00:15:00+03:00', midnight)).toBe(true);
    expect(isSameCalendarDay('2026-11-04T23:59:00+03:00', midnight)).toBe(false);
    expect(formatMessageDayLabel('2026-11-04T23:59:00+03:00', 'en', midnight)).toBe('Yesterday');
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
