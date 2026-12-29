import { translate } from '@/i18n';
import { lazyWithRecovery } from '@/lib/browser/lazyWithRecovery';

export const APP_NAME = 'TaskRite';

export const DashboardV2 = lazyWithRecovery(() => import('@/features/dashboard/pages/DashboardPage'));
export const GroupChatPage = lazyWithRecovery(() => import('@/features/group-chat/pages/GroupChatPage'));
export const Clockwork = lazyWithRecovery(() => import('@/features/clockwork/pages/Clockwork'));
export const Todos = lazyWithRecovery(() => import('@/features/todos/pages/Todos'));
export const SupportTickets = lazyWithRecovery(() => import('@/features/support-tickets/pages/SupportTickets'));
export const CustomerTicketPortal = lazyWithRecovery(
  () => import('@/features/customer-desk/pages/CustomerTicketPortal'),
);
export const CustomerTicketReporting = lazyWithRecovery(
  () => import('@/features/customer-desk/pages/CustomerDeskPage'),
);
export const ProductManagement = lazyWithRecovery(
  () => import('@/features/product-management/pages/ProductManagement'),
);
export const ProductDepartmentManagement = lazyWithRecovery(
  () => import('@/features/department-management/pages/ProductDepartmentManagement'),
);
export const UserManagement = lazyWithRecovery(() => import('@/features/user-management/pages/UserManagement'));
export const GitLabPage = lazyWithRecovery(() => import('@/features/gitlab/pages/GitLabWorkspace'));
export const TaskManagement = lazyWithRecovery(() => import('@/features/task-management/pages/TaskManagement'));
export const TaskWorkspacePage = lazyWithRecovery(() => import('@/features/task-management/pages/TaskWorkspacePage'));
export const TaskBacklogList = lazyWithRecovery(() => import('@/features/task-backlog/pages/TaskBacklogList'));
export const DeliveryControl = lazyWithRecovery(() => import('@/features/delivery-control/pages/DeliveryControl'));
export const CalendarPlanner = lazyWithRecovery(() => import('@/features/calendar/pages/CalendarPlanner'));
export const Profile = lazyWithRecovery(() => import('@/features/profile/pages/Profile'));
export const Preferences = lazyWithRecovery(() => import('@/features/profile/pages/Preferences'));
export const Billing = lazyWithRecovery(() => import('@/features/billing/pages/Billing'));
export const Checkout = lazyWithRecovery(() => import('@/features/checkout/pages/Checkout'));

export type TitleResolver = (args: {
  locale: 'tr' | 'en';
  t: (key: string, params?: Record<string, string | number>) => string;
}) => string;

export const routeTitles: Array<{ path: string; title: TitleResolver }> = [
  { path: '/login', title: ({ locale }) => translate(locale, 'ui.routeConfig.login') },
  { path: '/register', title: ({ locale }) => translate(locale, 'ui.routeConfig.register') },
  { path: '/verify-email', title: ({ locale }) => translate(locale, 'ui.routeConfig.verifyEmail') },
  { path: '/customer-portal/:accessKey', title: ({ locale }) => translate(locale, 'ui.routeConfig.customerPortal') },
  { path: '/', title: ({ t }) => t('sidebar.dashboard') },
  { path: '/dashboard', title: ({ t }) => t('sidebar.dashboard') },
  { path: '/crm/clockwork', title: ({ t }) => t('sidebar.clockwork') },
  { path: '/crm/todos', title: ({ t }) => t('sidebar.todos') },
  { path: '/crm/task-management', title: ({ t }) => t('sidebar.taskManagement') },
  { path: '/crm/products/:productId/tasks/:taskId', title: ({ t }) => t('sidebar.taskManagement') },
  { path: '/crm/task/:taskKey', title: ({ t }) => t('sidebar.taskManagement') },
  { path: '/crm/delivery-control', title: ({ t }) => t('sidebar.deliveryControl') },
  {
    path: '/crm/calendar',
    title: ({ locale, t }) => {
      const label = t('sidebar.calendar');
      return label === 'sidebar.calendar' ? translate(locale, 'ui.routeConfig.calendar') : label;
    },
  },
  { path: '/crm/task-backlog', title: ({ t }) => t('sidebar.taskBacklog') },
  { path: '/crm/gitlab/*', title: ({ t }) => t('sidebar.gitlab') },
  { path: '/crm/support-tickets/:ticketId', title: ({ t }) => t('supportTickets.title') },
  { path: '/crm/support-tickets', title: ({ locale }) => translate(locale, 'ui.routeConfig.supportRequests') },
  { path: '/crm/customer-ticket-reporting', title: ({ t }) => t('sidebar.customerTicketReporting') },
  { path: '/product-management', title: ({ t }) => t('sidebar.productManagement') },
  { path: '/crm/products/:productId', title: ({ t }) => t('sidebar.productManagement') },
  { path: '/crm/products/:workspaceProductId/departments/:departmentId', title: ({ t }) => t('sidebar.departments') },
  { path: '/crm/products', title: ({ t }) => t('sidebar.productManagement') },
  { path: '/crm/departments', title: ({ t }) => t('sidebar.departments') },
  { path: '/crm/system-user-management', title: ({ t }) => t('sidebar.systemUserManagement') },
  { path: '/crm/chat', title: ({ t }) => t('sidebar.groupChat') },
  { path: '/crm/profile', title: ({ locale }) => translate(locale, 'ui.routeConfig.profile') },
  { path: '/crm/preferences', title: ({ locale }) => translate(locale, 'ui.routeConfig.preferences') },
  { path: '/crm/billing', title: ({ t }) => t('sidebar.billing') },
  { path: '/crm/checkout', title: ({ locale }) => translate(locale, 'ui.routeConfig.checkout') },
  { path: '/calls/:callId', title: ({ locale }) => translate(locale, 'ui.routeConfig.call') },
  { path: '/accept-invite', title: ({ locale }) => translate(locale, 'ui.routeConfig.acceptInvite') },
];
