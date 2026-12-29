import type { ReactNode } from 'react';

export type SidebarItem = {
  label: string;
  path: string;
  icon: ReactNode;
};

type SidebarGroupSources = {
  itemsMain: readonly SidebarItem[];
  roleFilteredPrimaryWorkItems: readonly SidebarItem[];
  roleFilteredSecondaryWorkItems: readonly SidebarItem[];
  visibleCollaborationItems: readonly SidebarItem[];
  visibleSettingsItems: readonly SidebarItem[];
};

function findByPath(items: readonly SidebarItem[], path: string) {
  return items.find(item => item.path === path);
}

// Preserve the first item (and its object identity) for each path.
function compactItems(items: Array<SidebarItem | undefined>): SidebarItem[] {
  const seen = new Set<string>();
  return items.filter((item): item is SidebarItem => {
    if (!item || seen.has(item.path)) return false;
    seen.add(item.path);
    return true;
  });
}

/** Groups already-filtered items; access policy and section visibility remain in Sidebar. */
export function groupSidebarItems({
  itemsMain,
  roleFilteredPrimaryWorkItems,
  roleFilteredSecondaryWorkItems,
  visibleCollaborationItems,
  visibleSettingsItems,
}: SidebarGroupSources) {
  const agileItems = compactItems([
    findByPath(roleFilteredPrimaryWorkItems, '/crm/task-management'),
    findByPath(roleFilteredSecondaryWorkItems, '/crm/task-backlog'),
    findByPath(roleFilteredPrimaryWorkItems, '/crm/delivery-control'),
  ]);
  const collaborationItems = compactItems([
    findByPath(visibleCollaborationItems, '/crm/chat'),
    findByPath(roleFilteredPrimaryWorkItems, '/crm/calendar'),
    findByPath(roleFilteredPrimaryWorkItems, '/crm/support-tickets'),
  ]);
  const manageItems = compactItems([
    findByPath(visibleSettingsItems, '/crm/products'),
    findByPath(visibleSettingsItems, '/crm/departments'),
    findByPath(visibleSettingsItems, '/crm/system-user-management'),
    findByPath(visibleSettingsItems, '/crm/billing'),
  ]);
  // Main/grouped routes do not reappear in the fallback application list.
  const groupedPaths = new Set(
    [...itemsMain, ...agileItems, ...collaborationItems, ...manageItems].map(item => item.path),
  );
  const appItems = compactItems([
    findByPath(roleFilteredPrimaryWorkItems, '/crm/clockwork'),
    findByPath(roleFilteredSecondaryWorkItems, '/crm/todos'),
    findByPath(roleFilteredPrimaryWorkItems, '/crm/gitlab'),
    ...roleFilteredPrimaryWorkItems,
    ...roleFilteredSecondaryWorkItems,
    ...visibleCollaborationItems,
    ...visibleSettingsItems,
  ]).filter(item => !groupedPaths.has(item.path));
  return { agileItems, collaborationItems, manageItems, appItems };
}
