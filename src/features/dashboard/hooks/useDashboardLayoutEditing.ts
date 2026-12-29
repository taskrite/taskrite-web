import React from 'react';
import type { LayoutItem } from 'react-grid-layout';
import type { DashboardWidgetPreference } from '../types';
import { CONTENT_ROW_HEIGHT } from '../utils/dashboardComposition';
import { applyPatches, compactVisibleWidgets, moveInReadingOrder, patchesFromLayout } from '../utils/layoutEditing';
import { getWidgetSizeGrid, GRID_COLUMNS, type WidgetSize } from '../utils/widgetGrid';
import type { DashboardWidgets } from './useDashboardWidgets';

type UseDashboardLayoutEditingOptions = {
  widgets: DashboardWidgets;
  gridLayout: LayoutItem[];
  recommendedWidgetKeys?: string[];
  rowHeight: number;
  /** Dragging and resizing are only meant for the desktop grid; other breakpoints show derived positions. */
  canEditGrid: boolean;
  onChange?: (preferences: DashboardWidgetPreference[]) => void;
  /** Called after a change that was made from the settings menu of a widget. */
  onMenuActionDone: () => void;
};

/** Customize mode: every change reports the complete preferences; the page keeps them as a draft. */
export function useDashboardLayoutEditing({
  widgets: { eligibleWidgets, eligibleByKey, preferenceByKey },
  gridLayout,
  recommendedWidgetKeys,
  rowHeight,
  canEditGrid,
  onChange,
  onMenuActionDone,
}: UseDashboardLayoutEditingOptions) {
  const applyLayout = React.useCallback(
    (layout: readonly LayoutItem[]) => {
      if (!canEditGrid) return;
      const patches = patchesFromLayout(layout, eligibleByKey, preferenceByKey);
      onChange?.(applyPatches(eligibleWidgets, preferenceByKey, patches, recommendedWidgetKeys));
    },
    [canEditGrid, eligibleByKey, eligibleWidgets, onChange, preferenceByKey, recommendedWidgetKeys],
  );

  const updateWidget = (widgetKey: string, patch: Partial<DashboardWidgetPreference>) => {
    const current = preferenceByKey.get(widgetKey);
    const preference = { widgetKey, isVisible: true, position: 1, ...current, ...patch };
    onChange?.(
      compactVisibleWidgets(applyPatches(eligibleWidgets, preferenceByKey, [preference], recommendedWidgetKeys)),
    );
  };

  /** A wider widget moves left when it would no longer fit in its columns. */
  const setGridSize = (widgetKey: string, size: { w: number; h?: number }) => {
    const x = Math.min(preferenceByKey.get(widgetKey)?.x ?? 0, GRID_COLUMNS - size.w);
    updateWidget(widgetKey, { ...size, x });
  };

  const setSize = (widgetKey: string, size: WidgetSize) => {
    const widget = eligibleByKey.get(widgetKey);
    if (!widget || !widget.supportedSizes.includes(size)) return;
    const grid = getWidgetSizeGrid(size, widget);
    if (rowHeight === CONTENT_ROW_HEIGHT && widgetKey === 'quick-actions') grid.h = 2;
    setGridSize(widgetKey, grid);
    onMenuActionDone();
  };

  const move = (widgetKey: string, direction: -1 | 1) => {
    const patches = moveInReadingOrder(gridLayout, widgetKey, direction, eligibleByKey, preferenceByKey);
    if (!patches) return;
    onChange?.(applyPatches(eligibleWidgets, preferenceByKey, patches, recommendedWidgetKeys));
    onMenuActionDone();
  };

  return {
    applyLayout,
    setVisible: (widgetKey: string, isVisible: boolean) => updateWidget(widgetKey, { isVisible }),
    setWidth: (widgetKey: string, w: number) => setGridSize(widgetKey, { w }),
    setSize,
    move,
  };
}

export type DashboardLayoutEditing = ReturnType<typeof useDashboardLayoutEditing>;
