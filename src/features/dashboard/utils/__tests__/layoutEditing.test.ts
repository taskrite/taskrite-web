import type { DashboardWidgetPreference } from '../../types';
import { dashboardWidgetRegistry } from '../departmentDashboardModel';
import {
  applyPatches,
  compactVisibleWidgets,
  moveInReadingOrder,
  patchesFromLayout,
  toGridLayout,
} from '../layoutEditing';

const widgets = ['personal-summary', 'my-work', 'activity-feed'].map(key =>
  dashboardWidgetRegistry.find(widget => widget.key === key)!,
);
const widgetByKey = new Map(widgets.map(widget => [widget.key, widget]));
const preference = (widgetKey: string, grid: Partial<DashboardWidgetPreference> = {}): DashboardWidgetPreference => ({
  widgetKey,
  isVisible: true,
  position: 1,
  x: 0,
  y: 0,
  w: 6,
  h: 2,
  ...grid,
});
const byKey = (preferences: DashboardWidgetPreference[]) => new Map(preferences.map(item => [item.widgetKey, item]));

test('stored geometry outside of the grid is brought back into it', () => {
  const [summary] = toGridLayout(widgets, byKey([preference('personal-summary', { x: 11, y: -4, w: 20, h: 30 })]));
  expect(summary).toMatchObject({ x: 0, y: 0, w: 12, h: 8 });
  const [narrow] = toGridLayout(widgets, byKey([preference('personal-summary', { x: 11, w: 1, h: 0 })]));
  expect(narrow).toMatchObject({ x: 9, w: 3, h: 1 });
});

test('a change always yields complete preferences and keeps what it does not mention', () => {
  const stored = byKey([preference('my-work', { isVisible: false, position: 7, x: 5, y: 3 })]);
  const result = applyPatches(widgets, stored, [preference('activity-feed', { y: 9 })], ['personal-summary']);
  expect(result.map(item => item.widgetKey)).toEqual(['personal-summary', 'my-work', 'activity-feed']);
  expect(result[0].isVisible).toBe(true);
  expect(result[1]).toEqual(preference('my-work', { isVisible: false, position: 7, x: 5, y: 3 }));
  expect(result[2]).toMatchObject({ y: 9 });
});

test('compacting closes gaps between visible widgets and leaves hidden ones where they were', () => {
  const result = compactVisibleWidgets([
    preference('personal-summary', { w: 12 }),
    preference('my-work', { isVisible: false, y: 2 }),
    preference('activity-feed', { y: 6 }),
  ]);
  expect(result.map(item => item.y)).toEqual([0, 2, 2]);
});

test('positions follow the reading order that the grid reports', () => {
  const layout = [
    { i: 'activity-feed', x: 6, y: 2, w: 6, h: 2 },
    { i: 'my-work', x: 0, y: 2, w: 6, h: 2 },
    { i: 'personal-summary', x: 0, y: 0, w: 12, h: 2 },
  ];
  const patches = patchesFromLayout(layout, widgetByKey, new Map());
  expect(Object.fromEntries(patches.map(item => [item.widgetKey, item.position]))).toEqual({
    'personal-summary': 1,
    'my-work': 2,
    'activity-feed': 3,
  });
});

test('moving lays the rows out again and stops at both ends', () => {
  const preferences = byKey([
    preference('personal-summary', { w: 12 }),
    preference('my-work', { y: 2 }),
    preference('activity-feed', { x: 6, y: 2 }),
  ]);
  const layout = toGridLayout(widgets, preferences);
  const move = (key: string, direction: -1 | 1) => moveInReadingOrder(layout, key, direction, widgetByKey, preferences);
  expect(move('my-work', -1)?.map(({ widgetKey, x, y }) => [widgetKey, x, y])).toEqual([
    ['my-work', 0, 0],
    ['personal-summary', 0, 2],
    ['activity-feed', 0, 4],
  ]);
  expect(move('personal-summary', -1)).toBeNull();
  expect(move('activity-feed', 1)).toBeNull();
  expect(move('unknown', 1)).toBeNull();
});
