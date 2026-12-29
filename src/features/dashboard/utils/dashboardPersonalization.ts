import type { DashboardContext, DashboardData, DashboardWidgetPreference } from '../types';
import { layoutToPreferences } from '../api/dashboardPayload';
import { dashboardWidgetRegistry } from './departmentDashboardModel';
import { getDefaultWidgetGrid } from './widgetGrid';
import { composeDefaultDashboard } from './dashboardComposition';
import { field } from '@/lib/api/payload';

export function prepareDashboardPreferences(
  context: DashboardContext,
  data: DashboardData,
): DashboardWidgetPreference[] {
  const layout = context.layout;
  const stored = layoutToPreferences(layout);
  const inherited = Boolean(field(layout, 'isInherited', 'IsInherited'));
  const version = field(layout, 'version', 'Version') ?? 1;
  if (version === 0 && !inherited) {
    const defaults = stored.map(item =>
      item.widgetKey === 'active-sprint' ? { ...item, isVisible: Boolean(data.activeSprints?.length) } : item,
    );
    return composeDefaultDashboard(defaults, data, context.activeDepartment);
  }
  const present = new Set(stored.map(item => item.widgetKey));
  const allowed = new Set(context.eligibleWidgets?.map(item => item.key) ?? []);
  // New recommendations never silently modify a saved/inherited user's visibility or geometry.
  return [
    ...stored,
    ...dashboardWidgetRegistry
      .filter(widget => allowed.has(widget.key) && !present.has(widget.key))
      .map((widget, index) => ({
        widgetKey: widget.key,
        isVisible: false,
        position: stored.length + index + 1,
        ...getDefaultWidgetGrid(widget),
      })),
  ];
}

export type DashboardProfile = 'personal' | 'team' | 'management';
const profileKeys: Record<DashboardProfile, string[]> = {
  personal: ['personal-summary', 'my-work', 'active-sprint', 'today-agenda', 'activity-feed', 'quick-actions'],
  team: ['personal-summary', 'team-capacity', 'delivery-rhythm', 'my-work', 'activity-feed', 'quick-actions'],
  management: [
    'personal-summary',
    'department-insights',
    'team-capacity',
    'development-flow',
    'support-queue',
    'delivery-rhythm',
    'quick-actions',
  ],
};
export function dashboardProfilePreferences(
  base: DashboardWidgetPreference[],
  eligible: string[],
  profile: DashboardProfile,
): DashboardWidgetPreference[] {
  const allowed = new Set(eligible),
    visible = new Set(profileKeys[profile]);
  return base.map(item => ({ ...item, isVisible: allowed.has(item.widgetKey) && visible.has(item.widgetKey) }));
}
