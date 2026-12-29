// Width and height rules of the widgets on the 12 column desktop grid.
import type { DashboardWidgetDefinition } from '../types';

export type WidgetSize = DashboardWidgetDefinition['defaultSize'];
type BySize = Record<WidgetSize, number>;

export const GRID_COLUMNS = 12;

const DEFAULT_WIDTHS: BySize = { small: 3, medium: 6, large: 12 };
const WIDTHS: Record<string, BySize> = {
  'delivery-rhythm': { small: 8, medium: 8, large: 12 },
  'department-insights': { small: 4, medium: 6, large: 12 },
};

const DEFAULT_HEIGHTS: BySize = { small: 2, medium: 3, large: 4 };
const HEIGHTS: Record<string, BySize> = {
  'personal-summary': { small: 2, medium: 2, large: 2 },
  'quick-actions': { small: 3, medium: 2, large: 2 },
  'delivery-rhythm': { small: 4, medium: 4, large: 5 },
};

const DEFAULT_HEIGHT_BOUNDS = { minH: 2, maxH: 4 };
const HEIGHT_BOUNDS: Record<string, { minH: number; maxH: number }> = {
  'personal-summary': { minH: 2, maxH: 2 },
  'delivery-rhythm': { minH: 3, maxH: 5 },
  'development-flow': { minH: 3, maxH: 4 },
  'team-weekly': { minH: 4, maxH: 8 },
};

/** Starting places of the standard layout. Widgets that are not listed flow in registry order. */
const DEFAULT_GRIDS: Record<string, { x: number; y: number; w: number; h: number }> = {
  'personal-summary': { x: 0, y: 0, w: 12, h: 2 },
  'my-work': { x: 0, y: 2, w: 6, h: 3 },
  'quick-actions': { x: 6, y: 2, w: 6, h: 2 },
  'activity-feed': { x: 0, y: 5, w: 6, h: 3 },
  'team-capacity': { x: 6, y: 5, w: 6, h: 3 },
  'team-weekly': { x: 0, y: 15, w: 12, h: 6 },
  'delivery-rhythm': { x: 0, y: 8, w: 8, h: 4 },
  'department-insights': { x: 8, y: 8, w: 4, h: 3 },
  'support-queue': { x: 0, y: 12, w: 6, h: 3 },
  'development-flow': { x: 6, y: 12, w: 6, h: 3 },
};

export function getWidgetHeightBounds(widget: DashboardWidgetDefinition) {
  return HEIGHT_BOUNDS[widget.key] ?? DEFAULT_HEIGHT_BOUNDS;
}

function getWidgetDefaultHeight(widget: DashboardWidgetDefinition, size: WidgetSize) {
  const { minH, maxH } = getWidgetHeightBounds(widget);
  const preferred = (HEIGHTS[widget.key] ?? DEFAULT_HEIGHTS)[size];
  return Math.max(minH, Math.min(maxH, preferred));
}

export function getWidgetSizeGrid(size: WidgetSize, widget: DashboardWidgetDefinition) {
  return { w: (WIDTHS[widget.key] ?? DEFAULT_WIDTHS)[size], h: getWidgetDefaultHeight(widget, size) };
}

export function getDefaultWidgetGrid(widget: DashboardWidgetDefinition, index = 0) {
  const configured = DEFAULT_GRIDS[widget.key];
  if (configured) return { ...configured };

  const w = DEFAULT_WIDTHS[widget.defaultSize];
  const h = getWidgetDefaultHeight(widget, widget.defaultSize);
  const widgetsPerRow = GRID_COLUMNS / w;
  return { x: (index % widgetsPerRow) * w, y: Math.floor(index / widgetsPerRow) * h, w, h };
}

export function getClosestSupportedWidgetSize(widget: DashboardWidgetDefinition, width: number): WidgetSize {
  const distance = (size: WidgetSize) => Math.abs(getWidgetSizeGrid(size, widget).w - width);
  return widget.supportedSizes.reduce(
    (closest, candidate) => (distance(candidate) < distance(closest) ? candidate : closest),
    widget.supportedSizes[0] ?? widget.defaultSize,
  );
}

export function clampWidgetGrid(widget: DashboardWidgetDefinition, grid: { w: number; h: number }) {
  const size = getClosestSupportedWidgetSize(widget, grid.w);
  const { minH, maxH } = getWidgetHeightBounds(widget);
  return {
    w: getWidgetSizeGrid(size, widget).w,
    h: Math.max(minH, Math.min(maxH, grid.h || getWidgetDefaultHeight(widget, size))),
  };
}
