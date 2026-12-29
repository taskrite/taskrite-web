// Pure geometry behind customize mode: turns grid interactions into new widget preferences.
import { verticalCompactor, type LayoutItem } from 'react-grid-layout';
import type { DashboardWidgetDefinition, DashboardWidgetPreference } from '../types';
import { getDefaultWidgetGrid, GRID_COLUMNS } from './widgetGrid';

const MIN_WIDTH = 3;
const MAX_HEIGHT = 8;

export type PreferenceByKey = ReadonlyMap<string, DashboardWidgetPreference>;
type WidgetByKey = ReadonlyMap<string, DashboardWidgetDefinition>;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function boundSize(size: { w: number; h: number }) {
  return {
    w: clamp(Math.round(size.w), MIN_WIDTH, GRID_COLUMNS),
    h: clamp(Math.round(size.h), 1, MAX_HEIGHT),
  };
}

export function byGridPosition(left: { x: number; y: number }, right: { x: number; y: number }) {
  return left.y - right.y || left.x - right.x;
}

/** Without a stored choice the server's recommendation decides, and the registry when there is none. */
export function isShownByDefault(widget: DashboardWidgetDefinition, recommendedKeys?: string[]) {
  return recommendedKeys ? recommendedKeys.includes(widget.key) : widget.defaultVisible;
}

export function toGridLayout(widgets: DashboardWidgetDefinition[], preferenceByKey: PreferenceByKey): LayoutItem[] {
  return widgets.map((widget, index) => {
    const preference = preferenceByKey.get(widget.key);
    const defaults = getDefaultWidgetGrid(widget, index);
    const size = boundSize({ w: preference?.w ?? defaults.w, h: preference?.h ?? defaults.h });
    return {
      i: widget.key,
      x: clamp(preference?.x ?? defaults.x, 0, GRID_COLUMNS - size.w),
      y: Math.max(0, preference?.y ?? defaults.y),
      ...size,
      minW: MIN_WIDTH,
      maxW: GRID_COLUMNS,
      minH: widget.key === 'personal-summary' ? 2 : 1,
      maxH: MAX_HEIGHT,
    };
  });
}

/** Complete preferences of all eligible widgets: patch first, then the current value, then the default. */
export function applyPatches(
  widgets: DashboardWidgetDefinition[],
  preferenceByKey: PreferenceByKey,
  patches: DashboardWidgetPreference[],
  recommendedKeys?: string[],
): DashboardWidgetPreference[] {
  const patchByKey = new Map(patches.map(patch => [patch.widgetKey, patch]));
  return widgets.map((widget, index) => {
    const current = preferenceByKey.get(widget.key);
    const patch = patchByKey.get(widget.key);
    const defaults = getDefaultWidgetGrid(widget, index);
    return {
      widgetKey: widget.key,
      isVisible: patch?.isVisible ?? current?.isVisible ?? isShownByDefault(widget, recommendedKeys),
      position: patch?.position ?? current?.position ?? index + 1,
      x: patch?.x ?? current?.x ?? defaults.x,
      y: patch?.y ?? current?.y ?? defaults.y,
      ...boundSize({ w: patch?.w ?? current?.w ?? defaults.w, h: patch?.h ?? current?.h ?? defaults.h }),
    };
  });
}

/** Moves the visible widgets up into free rows; hidden ones keep their place for when they are shown again. */
export function compactVisibleWidgets(preferences: DashboardWidgetPreference[]): DashboardWidgetPreference[] {
  const packed = verticalCompactor.compact(
    preferences
      .filter(item => item.isVisible)
      .map(({ widgetKey, x = 0, y = 0, w = MIN_WIDTH, h = 1 }) => ({ i: widgetKey, x, y, w, h })),
    GRID_COLUMNS,
  );
  const gridByKey = new Map(packed.map(item => [item.i, item]));
  return preferences.map(item => {
    const grid = gridByKey.get(item.widgetKey);
    return grid ? { ...item, x: grid.x, y: grid.y } : item;
  });
}

/** Preferences for the layout that the grid reports after a drag or resize. */
export function patchesFromLayout(
  layout: readonly LayoutItem[],
  widgetByKey: WidgetByKey,
  preferenceByKey: PreferenceByKey,
): DashboardWidgetPreference[] {
  const positionByKey = new Map([...layout].sort(byGridPosition).map((item, index) => [item.i, index + 1]));
  return layout.map(item => {
    const isKnown = widgetByKey.has(item.i);
    const size = isKnown ? boundSize(item) : { w: item.w, h: item.h };
    return {
      widgetKey: item.i,
      isVisible: preferenceByKey.get(item.i)?.isVisible ?? true,
      position: positionByKey.get(item.i) ?? 1,
      x: isKnown ? clamp(item.x, 0, GRID_COLUMNS - size.w) : item.x,
      y: item.y,
      ...size,
    };
  });
}

/** Moves a widget one place in reading order and lays all rows out again. Null when it is already at the end. */
export function moveInReadingOrder(
  layout: readonly LayoutItem[],
  widgetKey: string,
  direction: -1 | 1,
  widgetByKey: WidgetByKey,
  preferenceByKey: PreferenceByKey,
): DashboardWidgetPreference[] | null {
  const order = [...layout].sort(byGridPosition).map(item => item.i);
  const currentIndex = order.indexOf(widgetKey);
  const nextIndex = currentIndex + direction;
  if (currentIndex < 0 || nextIndex < 0 || nextIndex >= order.length) return null;
  order.splice(currentIndex, 1);
  order.splice(nextIndex, 0, widgetKey);

  let x = 0;
  let y = 0;
  let currentRowHeight = 0;
  return order.map((key, index) => {
    const current = preferenceByKey.get(key);
    const defaults = getDefaultWidgetGrid(widgetByKey.get(key)!);
    const size = boundSize({ w: current?.w ?? defaults.w, h: current?.h ?? defaults.h });
    if (x + size.w > GRID_COLUMNS) {
      y += currentRowHeight;
      x = 0;
      currentRowHeight = 0;
    }
    const placed = { widgetKey: key, isVisible: true, position: index + 1, x, y, ...size };
    x += size.w;
    currentRowHeight = Math.max(currentRowHeight, size.h);
    return placed;
  });
}
