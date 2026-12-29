import { dashboardEligibleKeys } from '../widgetEligibility';
import { dashboardWidgetRegistry } from '../departmentDashboardModel';
import type { DashboardContext, DashboardData } from '../../types';

test('preferences, category and position cannot elevate server widget eligibility', () => {
  const context = {
    activeDepartment: { code: 'ADMINISTRATION', name: 'CTO', id: 1 },
    position: 'CTO',
    eligibleWidgets: [{ key: 'support-queue' }, { key: 'quick-actions' }],
  } as DashboardContext;
  expect(
    dashboardEligibleKeys(context, {
      capabilities: ['dashboard.support.view', 'dashboard.tasks.view'],
    } as DashboardData),
  ).toEqual(['support-queue', 'quick-actions']);
  expect(dashboardEligibleKeys(context, { capabilities: [] } as unknown as DashboardData)).toEqual(['quick-actions']);
  expect(dashboardEligibleKeys(null, null)).toEqual([]);
});

test('a newer stats permission response can remove older context entitlements', () => {
  const context = {
    eligibleWidgets: [
      { key: 'my-work' },
      { key: 'delivery-rhythm' },
      { key: 'team-capacity' },
      { key: 'support-queue' },
      { key: 'personal-summary' },
    ],
  } as DashboardContext;
  expect(dashboardEligibleKeys(context, { capabilities: ['dashboard.support.view'] } as DashboardData)).toEqual([
    'support-queue',
    'personal-summary',
  ]);
});

test('every registry entry describes dimensions, data capabilities and empty-state behavior', () => {
  expect(new Set(dashboardWidgetRegistry.map(widget => widget.key)).size).toBe(dashboardWidgetRegistry.length);
  for (const widget of dashboardWidgetRegistry) {
    expect(widget.minimumSize?.w).toBeGreaterThan(0);
    expect(widget.maximumSize?.h).toBeGreaterThanOrEqual(widget.minimumSize!.h);
    expect(widget.preferredLayout?.w).toBeGreaterThan(0);
    expect(Array.isArray(widget.requiredDataCapabilities)).toBe(true);
    expect(widget.emptyStateBehavior).toBe('compact');
  }
});
