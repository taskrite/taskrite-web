export type DashboardRole = 'developer' | 'support' | 'manager';

/** The role the dashboard is shaped for, from what the server lets this user read. */
export function dashboardRole(
  capabilities: readonly string[] | undefined,
  eligibleKeys: ReadonlySet<string>,
): DashboardRole {
  const has = (capability: string, widget: string) =>
    capabilities ? capabilities.includes(capability) : eligibleKeys.has(widget);
  if (has('dashboard.team.view', 'team-capacity')) return 'manager';
  if (has('dashboard.tasks.view', 'my-work')) return 'developer';
  return 'support';
}
