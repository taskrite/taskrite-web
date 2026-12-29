// Shared work-module catalog and visibility rules for Sidebar and Command Center.
export const WORK_NAVIGATION = [
  { label: 'supportRequests', path: '/crm/support-tickets', icon: 'supportRequests' },
  { label: 'taskManagement', path: '/crm/task-management', icon: 'taskManagement' },
  { label: 'deliveryControl', path: '/crm/delivery-control', icon: 'deliveryControl' },
  { label: 'calendar', path: '/crm/calendar', icon: 'calendar' },
  { label: 'clockwork', path: '/crm/clockwork', icon: 'clockwork' },
  { label: 'taskBacklog', path: '/crm/task-backlog', icon: 'taskBacklog' },
  { label: 'todos', path: '/crm/todos', icon: 'todos' },
  { label: 'customerTicketReporting', path: '/crm/customer-ticket-reporting', icon: 'customerTicketReporting' },
  { label: 'gitlab', path: '/crm/gitlab', icon: 'gitlab' },
] as const;

export type WorkNavigationAccess = {
  productOnlyMode: boolean;
  isRestrictedSupportUser: boolean;
  canAccessDeliveryControl: boolean;
  canAccessCustomerTicketPlugin: boolean;
  canAccessCustomerPages: boolean;
};

export function isWorkModuleVisible(path: string, access: WorkNavigationAccess) {
  if (access.productOnlyMode) return false;
  if (access.isRestrictedSupportUser && !['/crm/support-tickets', '/crm/customer-ticket-reporting'].includes(path))
    return false;
  if (path === '/crm/customer-ticket-reporting')
    return access.canAccessCustomerTicketPlugin && access.canAccessCustomerPages;
  if (path === '/crm/delivery-control') return access.canAccessDeliveryControl;
  return WORK_NAVIGATION.some(item => item.path === path);
}
