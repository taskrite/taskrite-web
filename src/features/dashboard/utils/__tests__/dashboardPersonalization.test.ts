import { prepareDashboardPreferences, dashboardProfilePreferences } from '../dashboardPersonalization';
import { matchesDashboardTaskFocus, readDashboardTaskFocus } from '../taskFocus';
import { dashboardEligibleKeys } from '../widgetEligibility';
import type { DashboardContext, DashboardData } from '../../types';

const context = (version = 4, inherited = false) =>
  ({
    activeDepartment: { id: 2, code: 'OTHER', name: 'Other' },
    eligibleWidgets: [{ key: 'quick-actions' }, { key: 'my-work' }, { key: 'active-sprint' }],
    layout: {
      version,
      isInherited: inherited,
      rowHeight: 64,
      widgets: [{ key: 'quick-actions', visible: true, x: 3, y: 13, w: 6, h: 4 }],
    },
  }) as DashboardContext;
test.each([
  [4, false],
  [0, true],
])('stored/inherited geometry survives new recommendations: %i %s', (version, inherited) => {
  const input = context(version, inherited),
    original = JSON.stringify(input);
  const result = prepareDashboardPreferences(input, { activeSprints: [{ id: 1 }] } as DashboardData);
  expect(result.find(item => item.widgetKey === 'quick-actions')).toEqual(
    expect.objectContaining({ x: 3, y: 13, w: 6, h: 4, isVisible: true }),
  );
  expect(result.filter(item => item.widgetKey !== 'quick-actions').every(item => !item.isVisible)).toBe(true);
  expect(JSON.stringify(input)).toBe(original);
});
test('new layout shows actual active sprints only when available; profiles never grant eligibility', () => {
  const input = context(0);
  input.layout!.widgets.push({ key: 'active-sprint', visible: false, x: 0, y: 0, w: 6, h: 3 });
  expect(
    prepareDashboardPreferences(input, {} as DashboardData).find(item => item.widgetKey === 'active-sprint')?.isVisible,
  ).toBe(false);
  const prefs = prepareDashboardPreferences(input, { activeSprints: [{ id: 1 }] } as DashboardData);
  expect(prefs.find(item => item.widgetKey === 'active-sprint')?.isVisible).toBe(true);
  for (const profile of ['personal', 'team', 'management'] as const)
    expect(
      dashboardProfilePreferences(prefs, ['quick-actions'], profile)
        .filter(item => item.isVisible)
        .map(item => item.widgetKey),
    ).toEqual(['quick-actions']);
  expect(dashboardEligibleKeys(input, { capabilities: [] } as unknown as DashboardData)).toEqual(['quick-actions']);
});
const now = new Date(2026, 10, 15, 0, 30); // Nov 15 on the device, whatever its time zone
const task = (dueDate: string | null, status = 'todo', priority = 'medium') => ({
  dueDate,
  status,
  priority,
  productColumnId: 1,
});
test('dashboard drilldowns use the days of the device, completion columns and the next seven days', () => {
  expect(matchesDashboardTaskFocus(task('2026-11-14T00:00:00'), 'overdue', [], now)).toBe(true);
  expect(matchesDashboardTaskFocus(task('2026-11-15T00:00:00'), 'today', [], now)).toBe(true);
  expect(matchesDashboardTaskFocus(task('2026-11-22T12:00:00'), 'upcoming', [], now)).toBe(true);
  expect(matchesDashboardTaskFocus(task('2026-11-23T00:00:00'), 'upcoming', [], now)).toBe(false);
  expect(matchesDashboardTaskFocus(task('2026-11-15T12:00:00'), 'upcoming', [], now)).toBe(false);
  expect(matchesDashboardTaskFocus(task(null, 'todo', 'critical'), 'high', [], now)).toBe(true);
  expect(matchesDashboardTaskFocus(task(null), 'open', [{ id: 1, status: 'done' }], now)).toBe(false);
  expect(matchesDashboardTaskFocus(task('invalid'), 'overdue', [], now)).toBe(false);
  expect(readDashboardTaskFocus('?dashboardFocus=owner&userId=2')).toBeNull();
  expect(readDashboardTaskFocus('?dashboardFocus=overdue')).toBe('overdue');
});
