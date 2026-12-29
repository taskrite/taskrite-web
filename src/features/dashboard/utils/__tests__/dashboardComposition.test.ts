import { compactEmptyAnalytics, composeDefaultDashboard, packResponsiveDashboard } from '../dashboardComposition';
import { emptyAnalyticsWidgets, hasWorkActivity, insightPresentation } from '../widgetContent';
import { dashboardVisualFixture, visualScenarios } from '../../__fixtures__/visualFixtures';

const viewports = [1920, 1440, 1280, 1024, 768, 390];
export function intersects(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

describe.each(visualScenarios)('synthetic %s composition', scenario => {
  test('fixture counts describe the same cohort', () => {
    const { data } = dashboardVisualFixture(scenario);
    expect(data.taskStatusData.reduce((sum, item) => sum + item.value, 0)).toBe(data.totalTasks);
    expect(data.weeklyProgressData.reduce((sum, day) => sum + day.created, 0)).toBe(data.totalTasks);
    if (scenario === 'administration')
      expect(data.teamPerformanceData.reduce((sum, item) => sum + item.tasks, 0)).toBe(data.totalTasks);
  });
  test.each(viewports)(
    'fits and packs without overlapping at %ipx viewport (geometry, not a browser screenshot)',
    viewport => {
      const fixture = dashboardVisualFixture(scenario),
        original = JSON.stringify(fixture.preferences);
      const composed = composeDefaultDashboard(fixture.preferences, fixture.data, fixture.department);
      const desktop = composed
        .filter(item => item.isVisible)
        .map(item => ({ i: item.widgetKey, x: item.x!, y: item.y!, w: item.w!, h: item.h! }));
      const available = viewport >= 1024 ? viewport - 280 : viewport - 32;
      const columns = available >= 1100 ? 12 : available >= 996 ? 8 : available >= 640 ? 6 : available >= 480 ? 4 : 2;
      const layout = columns === 12 ? desktop : packResponsiveDashboard(desktop, columns, available, 48);
      expect(JSON.stringify(fixture.preferences)).toBe(original);
      expect(layout.map(item => item.i).sort()).toEqual(fixture.keys.slice().sort());
      for (const [index, item] of layout.entries()) {
        expect(item.x).toBeGreaterThanOrEqual(0);
        expect(item.x + item.w).toBeLessThanOrEqual(columns);
        expect(item.h).toBeGreaterThan(0);
        for (const other of layout.slice(index + 1)) expect(intersects(item, other)).toBe(false);
      }
    },
  );
});

test('empty activity daily rows do not qualify as a chart', () => {
  const { data } = dashboardVisualFixture('empty');
  expect(data.weeklyProgressData).toHaveLength(7);
  expect(hasWorkActivity(data)).toBe(false);
  data.weeklyProgressData[2].completed = 1;
  expect(hasWorkActivity(data)).toBe(true);
});

test('empty desktop is compact and does not allocate chart-size empty boxes', () => {
  const fixture = dashboardVisualFixture('empty');
  const layout = composeDefaultDashboard(fixture.preferences, fixture.data, fixture.department);
  const key = (value: string) => layout.find(item => item.widgetKey === value)!;
  expect(key('quick-actions').h).toBe(1);
  expect(key('department-insights').h).toBe(1);
  expect(key('my-work').h).toBe(2);
  expect(key('delivery-rhythm').h).toBe(2);
  const pixels = Math.max(...layout.map(item => item.y! + item.h!)) * 60 - 12;
  expect(pixels).toBeLessThanOrEqual(480);
});

test('medium data charts share one row using valid 5/7 spans', () => {
  const fixture = dashboardVisualFixture('medium');
  const layout = composeDefaultDashboard(fixture.preferences, fixture.data, fixture.department);
  const task = layout.find(item => item.widgetKey === 'my-work')!,
    activity = layout.find(item => item.widgetKey === 'delivery-rhythm')!;
  expect(task.w! + activity.w!).toBe(12);
  expect(task.y).toBe(activity.y);
  expect(task.h).toBe(4);
  expect(activity.h).toBe(4);
});

test('unavailable metrics are omitted but a genuine measured zero is retained', () => {
  const fixture = dashboardVisualFixture('empty');
  let presentation = insightPresentation(fixture.data, fixture.department, true, 'en');
  expect(presentation.rows).toEqual([]);
  expect(presentation.missing).toBe(2);
  fixture.data.totalTasks = 1;
  fixture.data.taskCompletionRate = 0;
  presentation = insightPresentation(fixture.data, fixture.department, true, 'en');
  expect(presentation.rows).toEqual([expect.objectContaining({ value: '0%' })]);
});

test('hidden preferences stay hidden and no key is invented', () => {
  const fixture = dashboardVisualFixture('empty');
  const base = fixture.preferences.map(item => (item.widgetKey === 'my-work' ? { ...item, isVisible: false } : item));
  const layout = composeDefaultDashboard(base, fixture.data, fixture.department);
  expect(layout.find(item => item.widgetKey === 'my-work')?.isVisible).toBe(false);
  expect(layout).toHaveLength(base.length);
});

test('sparse defaults fit summaries and bound personal lists without mutating source geometry', () => {
  const fixture = dashboardVisualFixture('single');
  fixture.data.personalWork = { open: 1, overdue: 0, dueToday: 0, upcoming: 1, highPriority: 0, completedInPeriod: 0 };
  fixture.data.myTasks = [{ id: 'TASK-1', title: 'Synthetic', priority: 'medium', status: 'todo', column: 'Planned' }];
  fixture.data.teamPerformanceData = [{ name: 'Synthetic assignee', tasks: 1, completed: 0, hours: null }];
  const base = [
    ...fixture.preferences,
    { widgetKey: 'team-capacity', isVisible: true, position: 20, x: 3, y: 15, w: 7, h: 8 },
    { widgetKey: 'development-flow', isVisible: true, position: 21, x: 0, y: 22, w: 7, h: 8 },
  ];
  const before = JSON.stringify(base);
  const result = composeDefaultDashboard(base, fixture.data, fixture.department);
  const height = (key: string) => result.find(item => item.widgetKey === key)!.h;
  expect(height('my-work')).toBe(5);
  expect(height('team-capacity')).toBe(3);
  expect(height('development-flow')).toBe(3);
  expect(height('delivery-rhythm')).toBe(2);
  expect(JSON.stringify(base)).toBe(before);
  fixture.data.myTasks = Array.from({ length: 8 }, (_, index) => ({ ...fixture.data.myTasks![0], id: String(index) }));
  expect(
    composeDefaultDashboard(base, fixture.data, fixture.department).find(item => item.widgetKey === 'my-work')!.h,
  ).toBe(7);
});

test('all six empty analytics shrink for display while saved geometry and following widget order stay intact', () => {
  const { data, department } = dashboardVisualFixture('empty');
  const empty = emptyAnalyticsWidgets(data, department, true, true, 'en');
  expect([...empty]).toEqual([
    'department-insights',
    'team-capacity',
    'delivery-rhythm',
    'development-flow',
    'activity-feed',
    'support-queue',
  ]);
  const layout = [...empty, 'quick-actions'].map((i, index) => ({
    i,
    x: 0,
    y: index * 8,
    w: 6,
    h: i === 'quick-actions' ? 3 : 8,
  }));
  const displayed = compactEmptyAnalytics(layout, empty, 64, 14);
  expect(displayed.map(item => [item.i, item.y, item.h])).toEqual(
    layout.map((item, index) => [item.i, index * 2, item.i === 'quick-actions' ? 3 : 2]),
  );
  expect(layout[1]).toMatchObject({ y: 8, h: 8 });
});
