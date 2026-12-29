import { timeAgo } from '../notificationTime';

const now = Date.parse('2026-11-20T12:00:00Z');
const t = (key: string, params?: Record<string, string | number>) =>
  [key.replace('notificationBell.', ''), params?.count].filter(part => part !== undefined).join(':');
const ago = (seconds: number) => timeAgo(new Date(now - seconds * 1000).toISOString(), 'en', t, now);

test('switches unit at a minute, an hour, a day and a week', () => {
  expect(ago(59)).toBe('justNow');
  expect(ago(60)).toBe('minutesAgo:1');
  expect(ago(3_599)).toBe('minutesAgo:59');
  expect(ago(3_600)).toBe('hoursAgo:1');
  expect(ago(86_400)).toBe('daysAgo:1');
  expect(ago(604_799)).toBe('daysAgo:6');
  expect(ago(604_800)).toBe('11/13/2026');
});

test('says so when the time cannot be read', () => {
  expect(timeAgo('not a date', 'en', t, now)).toBe('unknownTime');
});
