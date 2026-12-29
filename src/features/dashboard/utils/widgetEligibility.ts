import type { DashboardContext, DashboardData } from '../types';

export const widgetDataCapabilities: Record<string, string[]> = {
  'my-work': ['dashboard.tasks.view'],
  'active-sprint': ['dashboard.tasks.view'],
  'today-agenda': ['dashboard.tasks.view'],
  'delivery-rhythm': ['dashboard.tasks.view'],
  'development-flow': ['dashboard.tasks.view'],
  'team-capacity': ['dashboard.team.view'],
  'team-weekly': ['dashboard.team.weekly.view'],
  'support-queue': ['dashboard.support.view'],
};

/** Server eligibility is authoritative; a newer data response can only remove access. */
export function dashboardEligibleKeys(context: DashboardContext | null, data: DashboardData | null): string[] {
  const keys = context?.eligibleWidgets?.map(widget => widget.key) ?? [];
  if (!data?.capabilities) return keys;
  const capabilities = new Set(data.capabilities);
  return keys.filter(key => {
    if (['personal-summary', 'activity-feed', 'department-insights'].includes(key))
      return capabilities.has('dashboard.tasks.view') || capabilities.has('dashboard.support.view');
    return (widgetDataCapabilities[key] ?? []).every(capability => capabilities.has(capability));
  });
}
