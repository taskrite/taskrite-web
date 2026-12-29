import {
  buildDefaultPreferences,
  dashboardWidgetRegistry,
  getDashboardOpenTaskCount,
  getDepartmentInsightRows,
  resolveVisibleWidgets,
} from '../departmentDashboardModel';
import { clampWidgetGrid } from '../widgetGrid';
import type { DashboardDepartment } from '../../types';

const softwareDepartment: DashboardDepartment = {
  id: 1,
  name: 'Software Development',
  code: 'SOFTWARE',
};

const itDepartment: DashboardDepartment = {
  id: 2,
  name: 'Information Technology',
  code: 'IT',
};

const salesDepartment: DashboardDepartment = {
  id: 3,
  name: 'Sales',
  code: 'SALES',
};

describe('departmentDashboardModel', () => {
  it('does not expose development widgets from department category alone', () => {
    const widgets = resolveVisibleWidgets(softwareDepartment, [], buildDefaultPreferences(softwareDepartment, []));

    expect(widgets.some(widget => widget.key === 'development-flow')).toBe(false);
  });

  it('allows GitLab-capable development widgets for authorized Software and IT users', () => {
    const permissions = ['dashboard.widget.development-flow'];
    const softwarePreferences = buildDefaultPreferences(softwareDepartment, permissions).map(preference =>
      preference.widgetKey === 'development-flow' ? { ...preference, isVisible: true } : preference,
    );
    const itPreferences = buildDefaultPreferences(itDepartment, permissions).map(preference =>
      preference.widgetKey === 'development-flow' ? { ...preference, isVisible: true } : preference,
    );
    const softwareWidgets = resolveVisibleWidgets(softwareDepartment, permissions, softwarePreferences);
    const itWidgets = resolveVisibleWidgets(itDepartment, permissions, itPreferences);

    expect(softwareWidgets.some(widget => widget.key === 'development-flow')).toBe(true);
    expect(itWidgets.some(widget => widget.key === 'development-flow')).toBe(true);
  });

  it('keeps optional operational widgets available without forcing them into the default layout', () => {
    const preferences = buildDefaultPreferences(itDepartment, ['dashboard.widget.development-flow']);
    const byKey = new Map(preferences.map(preference => [preference.widgetKey, preference]));
    const visibleWidgets = resolveVisibleWidgets(itDepartment, ['dashboard.widget.development-flow'], preferences);

    expect(byKey.get('support-queue')).toMatchObject({ isVisible: false });
    expect(byKey.get('development-flow')).toMatchObject({ isVisible: false });
    expect(visibleWidgets.some(widget => widget.key === 'support-queue')).toBe(false);
    expect(visibleWidgets.some(widget => widget.key === 'development-flow')).toBe(false);
  });

  it('uses backend eligibility keys as the authoritative widget access list', () => {
    const backendKeys = ['personal-summary', 'my-work', 'development-flow'];
    const preferences = buildDefaultPreferences(salesDepartment, [], backendKeys).map(preference =>
      preference.widgetKey === 'development-flow' ? { ...preference, isVisible: true } : preference,
    );
    const widgets = resolveVisibleWidgets(salesDepartment, [], preferences, backendKeys);

    expect(preferences.map(preference => preference.widgetKey)).toEqual([
      'personal-summary',
      'my-work',
      'development-flow',
    ]);
    expect(widgets.map(widget => widget.key)).toEqual(['personal-summary', 'my-work', 'development-flow']);
  });

  it('builds default preferences with constrained grid dimensions', () => {
    const preferences = buildDefaultPreferences(itDepartment, ['dashboard.widget.development-flow']);
    const byKey = new Map(preferences.map(preference => [preference.widgetKey, preference]));

    expect(byKey.get('personal-summary')).toMatchObject({ w: 12, h: 2 });
    expect(byKey.get('quick-actions')).toMatchObject({ w: 6, h: 2 });
    expect(byKey.get('team-capacity')).toMatchObject({ w: 6, h: 3 });
    expect(byKey.get('delivery-rhythm')).toMatchObject({ w: 8, h: 4 });
    expect(byKey.get('department-insights')).toMatchObject({ w: 4, h: 3 });
  });

  it('composes the default desktop dashboard in four compact rows', () => {
    const byKey = new Map(buildDefaultPreferences(itDepartment, []).map(item => [item.widgetKey, item]));

    expect(byKey.get('personal-summary')).toMatchObject({ x: 0, y: 0, w: 12, h: 2 });
    expect(byKey.get('my-work')).toMatchObject({ x: 0, y: 2, w: 6, h: 3 });
    expect(byKey.get('quick-actions')).toMatchObject({ x: 6, y: 2, w: 6, h: 2 });
    expect(byKey.get('activity-feed')).toMatchObject({ x: 0, y: 5, w: 6, h: 3 });
    expect(byKey.get('team-capacity')).toMatchObject({ x: 6, y: 5, w: 6, h: 3 });
    expect(byKey.get('delivery-rhythm')).toMatchObject({ x: 0, y: 8, w: 8, h: 4 });
    expect(byKey.get('department-insights')).toMatchObject({ x: 8, y: 8, w: 4, h: 3 });
    expect(byKey.get('support-queue')).toMatchObject({ isVisible: false });
  });

  it('does not treat a capped task preview as a total', () => {
    const data = {
      totalTasks: 0,
      openTasks: [{ id: 'task-1', title: 'Visible task' }],
    } as any;

    expect(getDashboardOpenTaskCount(data)).toBeNull();
    expect(
      getDashboardOpenTaskCount({ ...data, myWorkStatusData: [{ name: 'Review', value: 9, color: 'blue' }] }),
    ).toBe(9);
    expect(getDashboardOpenTaskCount({ ...data, myOpenTaskCount: 12 })).toBe(12);
    expect(getDashboardOpenTaskCount({ totalTasks: 5 } as any)).toBeNull();
  });

  it('keeps every registered widget size constrained to declared options', () => {
    for (const widget of dashboardWidgetRegistry) {
      expect(widget.supportedSizes).toContain(widget.defaultSize);
      expect(widget.supportedSizes.length).toBeGreaterThan(0);
    }
  });

  it('clamps incompatible saved widget heights without changing widget identity', () => {
    const teamCapacity = dashboardWidgetRegistry.find(widget => widget.key === 'team-capacity');
    const departmentInsights = dashboardWidgetRegistry.find(widget => widget.key === 'department-insights');
    const deliveryRhythm = dashboardWidgetRegistry.find(widget => widget.key === 'delivery-rhythm');

    expect(teamCapacity).toBeTruthy();
    expect(departmentInsights).toBeTruthy();
    expect(deliveryRhythm).toBeTruthy();
    expect(clampWidgetGrid(teamCapacity!, { w: 12, h: 9 })).toMatchObject({ w: 12, h: 4 });
    expect(clampWidgetGrid(departmentInsights!, { w: 12, h: 8 })).toMatchObject({ w: 12, h: 4 });
    expect(clampWidgetGrid(deliveryRhythm!, { w: 6, h: 8 })).toMatchObject({ w: 8, h: 5 });
  });

  it('does not show zero percent SLA performance when no SLA data exists', () => {
    expect(getDepartmentInsightRows(itDepartment, null, 'en')).toEqual([]);
    const rows = getDepartmentInsightRows(
      itDepartment,
      {
        totalTasks: 0,
        completedTasks: 0,
        openSupportTickets: 1,
        supportTickets: [{ id: 'ticket-1' }],
        slaComplianceRate: 0,
        slaObservationCount: 0,
      } as any,
      'en',
    );

    expect(rows.find(row => row.label === 'SLA performance')).toMatchObject({
      value: '-',
      hint: 'Not enough data',
    });

    const measuredRows = getDepartmentInsightRows(
      itDepartment,
      {
        totalTasks: 0,
        openSupportTickets: 1,
        slaComplianceRate: 0,
        slaObservationCount: 1,
      } as any,
      'en',
    );
    expect(measuredRows.find(row => row.label === 'SLA performance')?.value).toBe('0%');
  });

  it('uses measured weekly work and assigned tasks in insights', () => {
    const emptyWeek = getDepartmentInsightRows(
      softwareDepartment,
      { weeklyTotalTasks: 0, completionRate: 0 } as any,
      'en',
    );
    expect(emptyWeek.find(row => row.label === 'Weekly completion')?.value).toBe('-');

    const measuredWeek = getDepartmentInsightRows(
      softwareDepartment,
      {
        weeklyTotalTasks: 4,
        completionRate: 25,
      } as any,
      'en',
    );
    expect(measuredWeek.find(row => row.label === 'Weekly completion')?.value).toBe('25%');

    const itRows = getDepartmentInsightRows(
      itDepartment,
      {
        myOpenTaskCount: 12,
        openTasks: [{ id: 'task-1' }],
      } as any,
      'en',
    );
    expect(itRows.find(row => row.label === 'My open tasks')?.value).toBe(12);
  });
});
