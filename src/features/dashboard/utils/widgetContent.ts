// What the widgets have to show: shared by the widgets themselves and by the automatic layout.
import { translate } from '@/i18n';
import { formatPercent } from '@/lib/format/localeFormatting';
import type { DashboardData, DashboardDepartment } from '../types';
import { getDepartmentInsightRows } from './departmentDashboardModel';

type Locale = 'tr' | 'en';

const NO_VALUE = '-';

export function hasWorkActivity(data: DashboardData | null) {
  return (data?.weeklyProgressData ?? []).some(day => day.created > 0 || day.completed > 0);
}

export function dashboardActivityKind(type: string) {
  const key = type.toLowerCase();
  if (key.includes('task')) return 'task';
  if (key.includes('ticket') || key.includes('support')) return 'ticket';
  return 'other';
}

export function dashboardActivities(data: DashboardData | null, tasks: boolean, support: boolean) {
  return (data?.recentActivities ?? []).filter(item => {
    const kind = dashboardActivityKind(item.type);
    if (kind === 'task') return tasks;
    return kind === 'ticket' ? support : true;
  });
}

export function isEmptySupportQueue(data: DashboardData | null) {
  return (
    data?.openSupportTickets === 0 &&
    !data.supportTickets?.length &&
    !data.criticalTickets &&
    !data.attentionSummary?.unassignedTickets
  );
}

export function isEmptyDevelopmentFlow(data: DashboardData | null) {
  return data?.weeklyTotalTasks === 0 && !data.openIssues && !data.weeklyInProgressTasks && !data.weeklyPendingTasks;
}

export function emptyAnalyticsWidgets(
  data: DashboardData | null,
  department: DashboardDepartment,
  tasks: boolean,
  support: boolean,
  locale: Locale,
) {
  const empty = new Set<string>();
  if (!data) return empty;
  if (!insightPresentation(data, department, tasks, locale).rows.length) empty.add('department-insights');
  if (!data.teamPerformanceData?.some(member => member.tasks > 0 || member.completed > 0)) empty.add('team-capacity');
  if (!hasWorkActivity(data)) empty.add('delivery-rhythm');
  if (isEmptyDevelopmentFlow(data)) empty.add('development-flow');
  if (!dashboardActivities(data, tasks, support).length) empty.add('activity-feed');
  if (isEmptySupportQueue(data)) empty.add('support-queue');
  return empty;
}

/** Insight rows for the data that the server lets this user read. */
function capabilityInsightRows(data: DashboardData, capabilities: string[], tasks: boolean, locale: Locale) {
  const canSeeSupport = capabilities.includes('dashboard.support.view');
  const rows: Array<{ label: string; value: string; hint: string }> = [];
  if (canSeeSupport) {
    for (const department of data.departmentBreakdown ?? []) {
      rows.push({
        label: department.name,
        value: String(department.openRequests),
        hint: translate(locale, 'ui.dashboardComposition.openInboundRequests'),
      });
    }
  }
  if (tasks && capabilities.includes('dashboard.tasks.view')) {
    const isMeasured = data.totalTasks && Number.isFinite(data.taskCompletionRate);
    rows.push({
      label: translate(locale, 'ui.dashboardComposition.taskCompletionRate'),
      value: isMeasured ? formatPercent(data.taskCompletionRate, locale) : NO_VALUE,
      hint: translate(locale, 'ui.dashboardComposition.tasksCreatedSelectedPeriod'),
    });
  }
  if (canSeeSupport) {
    const isMeasured = (data.slaObservationCount ?? 0) > 0 && Number.isFinite(data.slaComplianceRate);
    rows.push({
      label: translate(locale, 'ui.dashboardComposition.resolutionSlaCompliance'),
      value: isMeasured ? formatPercent(data.slaComplianceRate, locale) : NO_VALUE,
      hint: translate(locale, 'ui.dashboardComposition.configuredResolutionPolicy'),
    });
  }
  return rows;
}

/** Rows with a value, and how many had to be left out because their value is not known yet. */
export function insightPresentation(
  data: DashboardData | null,
  department: DashboardDepartment,
  tasks: boolean,
  locale: Locale,
) {
  const rows = data?.capabilities
    ? capabilityInsightRows(data, data.capabilities, tasks, locale)
    : getDepartmentInsightRows(department, data, locale);
  const available = rows.filter(row => row.value !== NO_VALUE && Number.isFinite(parseFloat(String(row.value))));
  return { rows: available, missing: rows.length - available.length };
}
