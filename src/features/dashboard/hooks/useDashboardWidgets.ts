import React from 'react';
import { getT } from '@/i18n';
import type { DashboardData, DashboardDepartment, DashboardWidgetPreference } from '../types';
import { composeDefaultDashboard } from '../utils/dashboardComposition';
import { buildDefaultPreferences, dashboardWidgetRegistry, isWidgetEligible } from '../utils/departmentDashboardModel';
import { isShownByDefault } from '../utils/layoutEditing';

type UseDashboardWidgetsOptions = {
  locale: 'tr' | 'en';
  department: DashboardDepartment;
  permissions: string[];
  accessibleWidgetKeys?: string[] | null;
  recommendedWidgetKeys?: string[];
  preferences: DashboardWidgetPreference[];
  data: DashboardData | null;
  /** Arrange the widgets by their content instead of by the stored coordinates. */
  arrangeByContent: boolean;
};

/** The widgets this user may see, their effective preferences and the visible ones in order. */
export function useDashboardWidgets({
  locale,
  department,
  permissions,
  accessibleWidgetKeys,
  recommendedWidgetKeys,
  preferences,
  data,
  arrangeByContent,
}: UseDashboardWidgetsOptions) {
  const eligibleWidgets = React.useMemo(() => {
    const t = getT(locale);
    return dashboardWidgetRegistry
      .filter(widget => isWidgetEligible(widget, department, permissions, accessibleWidgetKeys))
      .map(widget => ({
        ...widget,
        title: t(`dashboardEnterprise.widgets.${widget.key}.title`),
        description: t(`dashboardEnterprise.widgets.${widget.key}.description`),
      }));
  }, [accessibleWidgetKeys, department, permissions, locale]);
  const eligibleByKey = React.useMemo(
    () => new Map(eligibleWidgets.map(widget => [widget.key, widget])),
    [eligibleWidgets],
  );

  const preferenceByKey = React.useMemo(() => {
    const base = preferences.length
      ? preferences
      : buildDefaultPreferences(department, permissions, accessibleWidgetKeys).map(preference => ({
          ...preference,
          isVisible: recommendedWidgetKeys
            ? recommendedWidgetKeys.includes(preference.widgetKey)
            : preference.isVisible,
        }));
    const effective = arrangeByContent
      ? composeDefaultDashboard(
          base.filter(item => eligibleByKey.has(item.widgetKey)),
          data,
          department,
        )
      : base;
    return new Map(effective.map(preference => [preference.widgetKey, preference]));
  }, [
    accessibleWidgetKeys,
    department,
    permissions,
    preferences,
    recommendedWidgetKeys,
    arrangeByContent,
    data,
    eligibleByKey,
  ]);

  const visibleWidgets = React.useMemo(() => {
    const positionOf = (widget: (typeof eligibleWidgets)[number]) =>
      preferenceByKey.get(widget.key)?.position ?? widget.sortOrder;
    return eligibleWidgets
      .filter(widget => preferenceByKey.get(widget.key)?.isVisible ?? isShownByDefault(widget, recommendedWidgetKeys))
      .sort((left, right) => positionOf(left) - positionOf(right));
  }, [eligibleWidgets, preferenceByKey, recommendedWidgetKeys]);

  return { eligibleWidgets, eligibleByKey, preferenceByKey, visibleWidgets };
}

export type DashboardWidgets = ReturnType<typeof useDashboardWidgets>;
