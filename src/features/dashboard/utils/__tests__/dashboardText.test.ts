import type { DashboardData } from '../../types';
import { activityPath, describeActivity } from '../activityText';
import { formatDuration, formatNumber } from '../metricFormat';
import { buildPageCopy } from '../pageCopy';
import { buildStatusLine, buildUpdatedLabel } from '../statusLine';
import { summarizeWorkload } from '../teamWorkload';

type Activity = DashboardData['recentActivities'][number];
const activity = (values: Partial<Activity>) =>
  ({ id: '1', type: 'task_updated', title: 'Release', user: 'Anna', time: '', ...values }) as Activity;

test('greets by the time of day in the business time zone', () => {
  // Turkey is three hours ahead of UTC.
  expect(buildPageCopy('en', 'Anna', new Date('2026-03-10T08:59:00Z')).greeting).toBe('Good morning, Anna');
  expect(buildPageCopy('en', '', new Date('2026-03-10T09:00:00Z')).greeting).toBe('Good afternoon');
  expect(buildPageCopy('tr', '', new Date('2026-03-10T15:00:00Z')).greeting).toBe('İyi akşamlar');
});

test('the status line only names what is known and needs attention', () => {
  const data = {
    personalWork: { open: 3, overdue: 0, dueToday: 2 },
    sprintDataAvailable: true,
    activeSprints: [{ name: 'Sprint 7', remainingDays: 0 }],
  } as unknown as DashboardData;
  const line = buildStatusLine(data, true, 'en');
  expect(line).toContain('3');
  expect(line).not.toMatch(/overdue/i);
  expect(line).toContain(' · ');
  expect(line).toContain('Sprint 7');
  expect(buildStatusLine(data, false, 'en')).not.toContain(' · ');
  expect(buildStatusLine(null, true, 'en')).toBe('');
});

test('the age of the data is given in minutes, then in full hours', () => {
  const minutesLater = (minutes: number) => buildUpdatedLabel(0, minutes * 60_000, 'en');
  expect(buildUpdatedLabel(null, 0, 'en')).toBe('');
  expect(minutesLater(0.9)).toBe(minutesLater(0));
  expect(minutesLater(59)).toContain('59');
  expect(minutesLater(119)).toContain('1');
});

test('missing and invalid numbers never look like a zero', () => {
  expect(formatNumber(undefined, 'en')).toBe('—');
  expect(formatNumber(Number.NaN, 'en')).toBe('—');
  expect(formatNumber(0, 'en')).toBe('0');
  expect(formatDuration(null, 'en')).toBe('—');
  expect(formatDuration(119.4, 'en')).toContain('119');
  expect(formatDuration(150, 'en')).toContain('2.5');
});

test('contradicting team numbers are reported as unknown instead of negative open work', () => {
  const member = (name: string, tasks: number, completed: number) => ({ name, tasks, completed, hours: null });
  expect(summarizeWorkload([member('Anna', 1, 2)], 'Unassigned')).toBeNull();
  expect(summarizeWorkload(undefined, 'Unassigned')).toBeNull();
  const workload = summarizeWorkload([member('Anna', 3, 2), member(' ', 5, 0), member('Zoe', 0, 0)], 'Unassigned');
  expect(workload?.entries.map(entry => [entry.name, entry.open])).toEqual([
    ['Unassigned', 5],
    ['Anna', 1],
  ]);
  expect(workload?.totals).toEqual({ open: 6, tasks: 8, completed: 2 });
});

test('activities name the person and open the record they belong to', () => {
  expect(describeActivity(activity({ action: 'Created' }), 'en')).toMatch(/^Anna · /);
  expect(describeActivity(activity({ field: 'custom', value: 'x' }), 'en')).toContain(' → x');
  expect(activityPath(activity({ sourceId: 'task-4' }))).toBe('/crm/task-management?taskId=4&taskDrawer=1');
  expect(activityPath(activity({ type: 'SupportTicket', sourceId: 'SUP-9' }))).toBe(
    '/crm/support-tickets?ticketId=9&ticketDrawer=1',
  );
  expect(activityPath(activity({ type: 'other', sourceId: '1' }))).toBeNull();
  expect(activityPath(activity({ sourceId: undefined }))).toBeNull();
});
