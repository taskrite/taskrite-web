import React from 'react';
import type { LayoutItem } from 'react-grid-layout';
import type { DashboardData, DashboardDepartment, DashboardWidgetDefinition } from '../types';
import { compactEmptyAnalytics, gridGap, packResponsiveDashboard } from '../utils/dashboardComposition';
import { breakpointFor, GRID_COLUMNS_BY_BREAKPOINT, type GridBreakpoint } from '../utils/gridBreakpoints';
import { byGridPosition } from '../utils/layoutEditing';
import { emptyAnalyticsWidgets } from '../utils/widgetContent';

const NO_WIDGETS: ReadonlySet<string> = new Set();

type UseDisplayLayoutOptions = {
  widgets: DashboardWidgetDefinition[];
  gridLayout: LayoutItem[];
  gridWidth: number;
  rowHeight: number;
  editing: boolean;
  data: DashboardData | null;
  department: DashboardDepartment;
  locale: 'tr' | 'en';
  showTaskMetrics: boolean;
  showSupport: boolean;
  /** The header menu already offers the create shortcuts, so the quick actions widget would repeat them. */
  hasCreateMenu: boolean;
};

/**
 * What the grid shows, as opposed to what is stored. Outside customize mode department insights without any value
 * are left out and other empty analytics collapse to a compact row. While customizing everything stays in place.
 */
export function useDisplayLayout({
  widgets,
  gridLayout,
  gridWidth,
  rowHeight,
  editing,
  data,
  department,
  locale,
  showTaskMetrics,
  showSupport,
  hasCreateMenu,
}: UseDisplayLayoutOptions) {
  const emptyWidgets = React.useMemo(
    () => (editing ? NO_WIDGETS : emptyAnalyticsWidgets(data, department, showTaskMetrics, showSupport, locale)),
    [editing, data, department, showTaskMetrics, showSupport, locale],
  );
  const hiddenWidgets = React.useMemo(() => {
    const hidden = new Set<string>();
    if (!editing && hasCreateMenu) hidden.add('quick-actions');
    if (emptyWidgets.has('department-insights')) hidden.add('department-insights');
    return hidden;
  }, [editing, hasCreateMenu, emptyWidgets]);

  const displayLayout = React.useMemo(() => {
    if (editing) return gridLayout;
    const hasHiddenWidget = gridLayout.some(item => hiddenWidgets.has(item.i));
    return compactEmptyAnalytics(
      hasHiddenWidget ? gridLayout.filter(item => !hiddenWidgets.has(item.i)) : gridLayout,
      emptyWidgets,
      rowHeight,
      gridGap(rowHeight),
      hasHiddenWidget,
    );
  }, [gridLayout, editing, emptyWidgets, rowHeight, hiddenWidgets]);

  const breakpoint = breakpointFor(gridWidth);
  const hasPersonalWork = showTaskMetrics && !!data?.personalWork;
  const responsiveLayouts = React.useMemo(() => {
    const pack = (name: GridBreakpoint) =>
      packResponsiveDashboard(displayLayout, GRID_COLUMNS_BY_BREAKPOINT[name], gridWidth, rowHeight, hasPersonalWork);
    return { lg: displayLayout, md: pack('md'), sm: pack('sm'), xs: pack('xs'), xxs: pack('xxs') };
  }, [displayLayout, gridWidth, rowHeight, hasPersonalWork]);

  // The DOM order follows the screen, so that keyboard and screen reader users meet the widgets as they look.
  const readingOrder = new Map(
    [...responsiveLayouts[breakpoint]].sort(byGridPosition).map((item, index) => [item.i, index]),
  );
  const orderedWidgets = widgets
    .filter(widget => !hiddenWidgets.has(widget.key))
    .sort((left, right) => (readingOrder.get(left.key) ?? 0) - (readingOrder.get(right.key) ?? 0));

  return {
    breakpoint,
    responsiveLayouts,
    orderedWidgets,
    /** Positions that were packed here are final; only the untouched desktop layout may be compacted by the grid. */
    compactByGrid: breakpoint === 'lg' && (editing || displayLayout === gridLayout),
  };
}
