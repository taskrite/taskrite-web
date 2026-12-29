// Which widgets exist, who may see them and how a department starts without a saved layout.
import { translate, type Locale } from '@/i18n';
import { dashboardWidgetDefinitions } from './widgetDefinitions';
import { widgetDataCapabilities } from './widgetEligibility';
import { getDefaultWidgetGrid, getWidgetHeightBounds, getWidgetSizeGrid } from './widgetGrid';
import type {
  DashboardData,
  DashboardDepartment,
  DashboardWidgetDefinition,
  DashboardWidgetPreference,
} from '../types';

const DELIVERY_POSITIONS = ['software-developer', 'business-analyst', 'product-owner'];
const RECOMMENDED_POSITIONS: Record<string, string[]> = {
  'my-work': DELIVERY_POSITIONS,
  'delivery-rhythm': DELIVERY_POSITIONS,
  'support-queue': ['support'],
};

function describeWidget(widget: DashboardWidgetDefinition): DashboardWidgetDefinition {
  const widths = widget.supportedSizes.map(size => getWidgetSizeGrid(size, widget).w);
  const heights = getWidgetHeightBounds(widget);
  return {
    ...widget,
    minimumSize: { w: Math.min(...widths), h: heights.minH },
    maximumSize: { w: Math.max(...widths), h: heights.maxH },
    preferredLayout: getDefaultWidgetGrid(widget),
    requiredDataCapabilities: widgetDataCapabilities[widget.key] ?? [],
    emptyStateBehavior: 'compact',
    positionRecommendations: RECOMMENDED_POSITIONS[widget.key] ?? [],
  };
}

export const dashboardWidgetRegistry = dashboardWidgetDefinitions.map(describeWidget);

export function isWidgetEligible(
  widget: DashboardWidgetDefinition,
  department: DashboardDepartment,
  permissions: string[],
  accessibleWidgetKeys?: Iterable<string> | null,
) {
  if (accessibleWidgetKeys) {
    const accessible = new Set(Array.from(accessibleWidgetKeys, key => String(key).toLowerCase()));
    return accessible.has(widget.key.toLowerCase());
  }

  const departmentCode = String(department.code || 'GENERAL').toUpperCase();
  const supported = widget.supportedDepartments.map(item => String(item).toUpperCase());
  if (!supported.includes(departmentCode)) return false;

  return (widget.requiredPermissions ?? []).every(permission => permissions.includes(permission));
}

export function resolveVisibleWidgets(
  department: DashboardDepartment,
  permissions: string[],
  preferences: DashboardWidgetPreference[],
  accessibleWidgetKeys?: Iterable<string> | null,
) {
  const preferenceByKey = new Map(preferences.map(preference => [preference.widgetKey, preference]));

  return dashboardWidgetRegistry
    .filter(widget => isWidgetEligible(widget, department, permissions, accessibleWidgetKeys))
    .filter(widget => preferenceByKey.get(widget.key)?.isVisible ?? widget.defaultVisible)
    .sort((left, right) => {
      const leftPosition = preferenceByKey.get(left.key)?.position ?? left.sortOrder;
      const rightPosition = preferenceByKey.get(right.key)?.position ?? right.sortOrder;
      return leftPosition - rightPosition;
    });
}

export function buildDefaultPreferences(
  department: DashboardDepartment,
  permissions: string[],
  accessibleWidgetKeys?: Iterable<string> | null,
): DashboardWidgetPreference[] {
  return dashboardWidgetRegistry
    .filter(widget => isWidgetEligible(widget, department, permissions, accessibleWidgetKeys))
    .map((widget, index) => ({
      widgetKey: widget.key,
      isVisible: widget.defaultVisible,
      position: index + 1,
      ...getDefaultWidgetGrid(widget, index),
    }));
}

export function getDashboardOpenTaskCount(dashboardData: DashboardData | null | undefined) {
  if (typeof dashboardData?.myOpenTaskCount === 'number') return dashboardData.myOpenTaskCount;
  if (Array.isArray(dashboardData?.myWorkStatusData))
    return dashboardData.myWorkStatusData.reduce((total, item) => total + item.value, 0);
  return null;
}

const DELIVERY_DEPARTMENTS = ['SOFTWARE'];
const SERVICE_DEPARTMENTS = ['IT', 'SUPPORT'];
const PRODUCT_DEPARTMENTS = ['PRODUCT', 'BUSINESS_ANALYSIS'];
const OPERATIONS_DEPARTMENTS = ['OPERATIONS', 'SALES', 'MARKETING', 'HR', 'FINANCE', 'ADMINISTRATION'];

/** Signals for API versions that do not send capabilities; "-" marks a value that was not measured. */
export function getDepartmentInsightRows(department: DashboardDepartment, data: DashboardData | null, locale: Locale) {
  if (!data) return [];
  const t = (key: string) => translate(locale, `ui.dashboardComposition.${key}`);
  const code = String(department.code || 'GENERAL').toUpperCase();
  const attention = data.attentionSummary;
  const hasSlaData = (data.slaObservationCount ?? 0) > 0;
  const measuredPercent = (measured: boolean, rate: number) =>
    measured && Number.isFinite(rate) ? `${Math.round(rate)}%` : '-';

  const myOpenTasks = {
    label: t('myOpenTasks'),
    value: getDashboardOpenTaskCount(data) ?? '-',
    hint: t('assignedToYou'),
  };
  const weeklyCompletion = {
    label: t('weeklyCompletion'),
    value: measuredPercent((data.weeklyTotalTasks ?? 0) > 0, data.completionRate),
    hint: t('tasksCreatedThisWeek'),
  };

  if (DELIVERY_DEPARTMENTS.includes(code)) {
    return [
      weeklyCompletion,
      { label: t('priorityTasks'), value: data.openIssues ?? '-', hint: t('highPriorityThisWeek') },
      { label: t('inProgress'), value: data.weeklyInProgressTasks ?? '-', hint: t('tasksCreatedThisWeek') },
    ];
  }

  if (SERVICE_DEPARTMENTS.includes(code)) {
    return [
      { label: t('openRequests'), value: data.openSupportTickets ?? '-', hint: t('visibleSupportWorkload') },
      {
        label: t('slaPerformance'),
        value: measuredPercent(hasSlaData, data.slaComplianceRate),
        hint: hasSlaData ? t('assignedTicketsThisWeek') : t('notEnoughData'),
      },
      myOpenTasks,
    ];
  }

  if (PRODUCT_DEPARTMENTS.includes(code)) {
    return [
      myOpenTasks,
      { label: t('overdueTasks'), value: attention?.overdueTasks ?? '-', hint: t('workNeedingAttention') },
      weeklyCompletion,
    ];
  }

  if (OPERATIONS_DEPARTMENTS.includes(code)) {
    return [
      myOpenTasks,
      { label: t('duePressure'), value: attention?.dueTodayTasks ?? '-', hint: t('dueToday') },
      { label: t('completed'), value: data.completedTasks ?? '-', hint: t('createdLastDay') },
    ];
  }

  return [
    myOpenTasks,
    { label: t('dueToday'), value: attention?.dueTodayTasks ?? '-', hint: t('needsActionToday') },
    { label: t('notifications'), value: data.recentActivities?.length ?? '-', hint: t('recentActivity') },
  ];
}
