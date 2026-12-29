// Automatic placement of the dashboard widgets on the grid.
import type { DashboardData, DashboardDepartment, DashboardWidgetPreference } from '../types';
import { hasWorkActivity, insightPresentation, isEmptyDevelopmentFlow, isEmptySupportQueue } from './widgetContent';
import { GRID_COLUMNS } from './widgetGrid';

export const CONTENT_ROW_HEIGHT = 48;
const CONTENT_GRID_GAP = 12;
/** Row gap of layouts that were saved before the compact 48px rows existed. */
const LEGACY_GRID_GAP = 14;

const EMPTY_CARD_PIXELS = 104;

type Rectangle = { x: number; y: number; w: number; h: number };

export function gridGap(rowHeight: number) {
  return rowHeight === CONTENT_ROW_HEIGHT ? CONTENT_GRID_GAP : LEGACY_GRID_GAP;
}

/** Grid rows that are needed for a pixel height; every row but the last also contributes its gap. */
function rowsFor(pixels: number, rowHeight: number, gap: number) {
  return Math.ceil((pixels + gap) / (rowHeight + gap));
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function overlaps(left: Rectangle, right: Rectangle) {
  return (
    left.x < right.x + right.w && left.x + left.w > right.x && left.y < right.y + right.h && left.y + left.h > right.y
  );
}

function firstFreeSlot(w: number, h: number, columns: number, placed: Rectangle[], firstRow = 0) {
  const end = Math.max(0, ...placed.map(item => item.y + item.h));
  for (let y = firstRow; y <= end; y++) {
    for (let x = 0; x <= columns - w; x++) {
      if (!placed.some(item => overlaps({ x, y, w, h }, item))) return { x, y };
    }
  }
  return { x: 0, y: end };
}

/** Collapse only unoccupied rows in the display copy, keeping each widget's column and row order. */
export function compactEmptyAnalytics<T extends Rectangle & { i: string; minH?: number }>(
  layout: T[],
  empty: ReadonlySet<string>,
  rowHeight: number,
  gap: number,
  collapseGaps = false,
): T[] {
  const compactHeight = rowsFor(EMPTY_CARD_PIXELS, rowHeight, gap);
  // collapseGaps: a widget was removed from the display copy, so its rows may now be unoccupied.
  if (!collapseGaps && !layout.some(item => empty.has(item.i) && item.h > compactHeight)) return layout;
  const compact = layout.map(item =>
    empty.has(item.i) && item.h > compactHeight
      ? { ...item, h: compactHeight, minH: Math.min(item.minH ?? 1, compactHeight) }
      : item,
  );
  const occupied = new Set<number>();
  for (const item of compact) {
    for (let row = item.y; row < item.y + item.h; row++) occupied.add(row);
  }
  const rows = [...occupied].sort((left, right) => left - right);
  const positions = new Map(rows.map((row, index) => [row, index]));
  return compact.map(item => ({ ...item, y: positions.get(item.y) ?? item.y }));
}

/** List header plus about one row per task; long lists scroll inside the card. */
function myWorkRows(data: DashboardData | null) {
  if (data?.personalWork) {
    const taskCount = Math.min(8, data.myTasks?.length ?? 0);
    return Math.min(7, Math.ceil((192 + 56 * taskCount) / 60));
  }
  const hasDistribution = (data?.myWorkStatusData ?? []).some(item => item.value > 0);
  if (!hasDistribution) return 2;
  return (data?.myOpenTaskCount ?? 0) <= 1 ? 3 : 4;
}

function deliveryRhythmRows(data: DashboardData | null) {
  const events = (data?.weeklyProgressData ?? []).reduce((sum, day) => sum + day.created + day.completed, 0);
  return hasWorkActivity(data) && events > 2 ? 4 : 2;
}

function activityFeedRows(data: DashboardData | null, showTasks: boolean) {
  const entries = (data?.recentActivities ?? []).filter(item => showTasks || !item.type.toLowerCase().includes('task'));
  return clamp(1 + Math.ceil(Math.min(5, entries.length) * 0.75), 2, 5);
}

function insightRows(count: number) {
  if (count === 0) return 1;
  return count > 4 ? 3 : 2;
}

function teamCapacityRows(groupCount: number) {
  if (groupCount === 0) return 2;
  return groupCount > 2 ? 4 : 3;
}

/** Widget sizes that fit the current content without scrolling or large empty areas. */
function contentSizes(
  data: DashboardData | null,
  department: DashboardDepartment,
  showTasks: boolean,
): Record<string, { w: number; h: number }> {
  const insightCount = insightPresentation(data, department, showTasks, 'en').rows.length;
  const teamGroups = (data?.teamPerformanceData ?? []).filter(item => item.tasks > 0 || item.completed > 0).length;
  const hasDevelopment = !isEmptyDevelopmentFlow(data);
  const hasWeeklyResults = data?.teamWeekly?.weeks.some(week => week.completedTasks > 0 || week.resolvedTickets > 0);
  return {
    'personal-summary': { w: 12, h: 2 },
    'quick-actions': { w: 12, h: 1 },
    'my-work': { w: data?.personalWork ? 7 : 5, h: myWorkRows(data) },
    'active-sprint': { w: 5, h: data?.activeSprints?.length ? 3 : 2 },
    'today-agenda': { w: 5, h: 3 },
    'delivery-rhythm': { w: hasWorkActivity(data) ? 7 : 6, h: deliveryRhythmRows(data) },
    'support-queue': { w: isEmptySupportQueue(data) ? 6 : 7, h: 2 + Math.min(3, data?.supportTickets?.length ?? 0) },
    'activity-feed': { w: 5, h: activityFeedRows(data, showTasks) },
    'department-insights': { w: 12, h: insightRows(insightCount) },
    'team-capacity': { w: teamGroups ? 7 : 6, h: teamCapacityRows(teamGroups) },
    'development-flow': { w: hasDevelopment ? 7 : 6, h: hasDevelopment ? 3 : 2 },
    'team-weekly': { w: 12, h: hasWeeklyResults ? 6 : 2 },
  };
}

const UNKNOWN_WIDGET_SIZE = { w: 6, h: 3 };

/** The user's own work comes first; the remaining widgets keep their stored order. */
function placementRank(hasPersonalWork: boolean) {
  const leading = hasPersonalWork
    ? ['personal-summary', 'my-work', 'active-sprint', 'quick-actions', 'delivery-rhythm']
    : ['personal-summary', 'quick-actions', 'my-work', 'active-sprint', 'delivery-rhythm'];
  return (widgetKey: string) => {
    const index = leading.indexOf(widgetKey);
    return index < 0 ? leading.length : index;
  };
}

/** Geometry only: never adds a key or changes visibility/permission. No stored layout enters this function implicitly. */
export function composeDefaultDashboard(
  base: DashboardWidgetPreference[],
  data: DashboardData | null,
  department: DashboardDepartment,
): DashboardWidgetPreference[] {
  const visible = base.filter(item => item.isVisible);
  const showTasks = visible.some(item => item.widgetKey === 'my-work');
  const sizes = contentSizes(data, department, showTasks);
  const rank = placementRank(!!data?.personalWork);
  const placed: Rectangle[] = [];
  const geometry = new Map<string, DashboardWidgetPreference>();
  [...visible]
    .sort((left, right) => rank(left.widgetKey) - rank(right.widgetKey) || left.position - right.position)
    .forEach((item, index) => {
      const { w, h } = sizes[item.widgetKey] ?? UNKNOWN_WIDGET_SIZE;
      const { x, y } = firstFreeSlot(w, h, GRID_COLUMNS, placed);
      placed.push({ x, y, w, h });
      geometry.set(item.widgetKey, { ...item, x, y, w, h, position: index + 1 });
    });
  return base.map(item => geometry.get(item.widgetKey) ?? { ...item });
}

type GridItem = Rectangle & { i: string; minH?: number; maxH?: number; minW?: number; maxW?: number };

const NARROW_WIDTH = 420;

function kpiPixels(contentWidth: number) {
  const cardHeight = contentWidth < NARROW_WIDTH ? 122 : 105;
  let rows = 4;
  if (contentWidth >= 900) rows = 1;
  else if (contentWidth >= 320) rows = 2;
  return rows * cardHeight + (rows - 1) * 12;
}

function quickActionPixels(contentWidth: number) {
  if (contentWidth < NARROW_WIDTH) return 128;
  return contentWidth < 600 ? 108 : 48;
}

/** Height that a widget needs because its content wraps on a smaller screen; 0 keeps the desktop height. */
function wrappedPixels(item: GridItem, columns: number, contentWidth: number, hasPersonalWork: boolean) {
  switch (item.i) {
    case 'personal-summary':
      return kpiPixels(contentWidth);
    case 'quick-actions':
      return quickActionPixels(contentWidth);
    case 'department-insights':
      if (item.w !== GRID_COLUMNS || contentWidth >= 700) return 0;
      return item.h === 1 ? 108 : 168;
    case 'my-work': {
      const tabsWrap = contentWidth < NARROW_WIDTH || (columns > 4 && contentWidth < 820);
      return hasPersonalWork && tabsWrap ? 270 : 0;
    }
    default:
      return 0;
  }
}

/** Smaller screens repack visible cards only. Desktop preferences remain immutable. */
export function packResponsiveDashboard<T extends GridItem>(
  layout: T[],
  columns: number,
  contentWidth: number,
  rowHeight: number,
  hasPersonalWork = false,
): T[] {
  const placed: Rectangle[] = [];
  let firstRow = 0;
  return [...layout]
    .sort((left, right) => left.y - right.y || left.x - right.x)
    .map(item => {
      const isFullWidth =
        item.w === GRID_COLUMNS || item.i === 'personal-summary' || item.i === 'quick-actions' || columns <= 4;
      const w = isFullWidth ? columns : columns / 2;
      const minPixels = wrappedPixels(item, columns, contentWidth, hasPersonalWork);
      const wrappedRows = minPixels ? rowsFor(minPixels, rowHeight, gridGap(rowHeight)) : item.h;
      const h = item.i === 'my-work' ? Math.max(item.h, wrappedRows) : wrappedRows;
      const { x, y } = firstFreeSlot(w, h, columns, placed, firstRow);
      // Never place a later card above an earlier one: the reading order stays the same on every screen.
      firstRow = y;
      placed.push({ x, y, w, h });
      return {
        ...item,
        x,
        y,
        w,
        h,
        minW: w,
        maxW: w,
        minH: minPixels ? h : item.minH,
        maxH: Math.max(h, item.maxH ?? h),
      };
    });
}
