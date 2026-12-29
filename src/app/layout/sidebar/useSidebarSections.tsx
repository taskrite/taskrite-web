import React from 'react';
import { WORK_NAVIGATION, isWorkModuleVisible } from '@/components/layout/workNavigation';
import { groupSidebarItems, type SidebarItem } from './sidebarNavigation';
import { SidebarIcon } from '@/components/icons/SidebarIcon';
import { useProduct } from '@/context/ProductContext';
import { useI18n } from '@/context/LanguageContext';
import { useWorkspaceExperience } from '@/context/WorkspaceExperienceContext';
import { useEnterpriseUserManagementAccess } from '@/hooks/useEnterpriseUserManagementAccess';
import { useCustomerTicketPluginAccess } from '@/features/entitlements/hooks/useCustomerTicketPluginAccess';

export type SidebarSection = {
  id: string;
  title: string;
  items: SidebarItem[];
  collapsible?: boolean;
};

const itemsMain: SidebarItem[] = [
  // Restricted support users land on support pages and never see the personal work view.
  { label: 'dashboard', path: '/', icon: <SidebarIcon name="dashboard" /> },
];

const itemsWork: SidebarItem[] = WORK_NAVIGATION.map(item => ({ ...item, icon: <SidebarIcon name={item.icon} /> }));

const itemsCollaboration: SidebarItem[] = [
  { label: 'groupChat', path: '/crm/chat', icon: <SidebarIcon name="groupChat" /> },
];

const itemsSettings: SidebarItem[] = [
  { label: 'productManagement', path: '/crm/products', icon: <SidebarIcon name="productManagement" /> },
  { label: 'billing', path: '/crm/billing', icon: <SidebarIcon name="billing" /> },
  { label: 'departments', path: '/crm/departments', icon: <SidebarIcon name="departments" /> },
  {
    label: 'systemUserManagement',
    path: '/crm/system-user-management',
    icon: <SidebarIcon name="systemUserManagement" />,
  },
];

const primaryWorkPaths = [
  '/crm/support-tickets',
  '/crm/task-management',
  '/crm/delivery-control',
  '/crm/calendar',
  '/crm/clockwork',
  '/crm/gitlab',
];
const restrictedWorkPaths = ['/crm/support-tickets', '/crm/customer-ticket-reporting'];

/** The navigation sections the signed-in person may see in the current product: access policy and grouping, no rendering. */
export function useSidebarSections() {
  const { t } = useI18n();
  const { hasProducts, currentProductId } = useProduct();
  const { authorizationStatus, isRestrictedSupportUser, canAccessSmtpSettings, canAccessDeliveryControl } =
    useWorkspaceExperience();
  const instanceUserManagementAccess = useEnterpriseUserManagementAccess();
  const customerAccess = useCustomerTicketPluginAccess();

  const navigationReady = authorizationStatus === 'authorized';
  const canAccessCustomerTicketPlugin = customerAccess.loading === false && customerAccess.hasAccess;
  const canAccessEnterpriseUserManagement = instanceUserManagementAccess.hasAccess;
  const canAccessCustomerPages = isRestrictedSupportUser || canAccessSmtpSettings;
  const productOnlyMode = !hasProducts || !currentProductId;

  const customerTicketsAllowed = (item: SidebarItem) =>
    item.path !== '/crm/customer-ticket-reporting' || canAccessCustomerTicketPlugin;
  const moduleVisible = (item: SidebarItem) =>
    isWorkModuleVisible(item.path, {
      productOnlyMode,
      isRestrictedSupportUser,
      canAccessDeliveryControl,
      canAccessCustomerTicketPlugin,
      canAccessCustomerPages,
    });

  const roleFilteredPrimaryWorkItems = productOnlyMode
    ? []
    : itemsWork
        .filter(item => (isRestrictedSupportUser ? restrictedWorkPaths : primaryWorkPaths).includes(item.path))
        .filter(customerTicketsAllowed)
        .filter(moduleVisible);
  const roleFilteredSecondaryWorkItems =
    productOnlyMode || isRestrictedSupportUser
      ? []
      : itemsWork
          .filter(item => !primaryWorkPaths.includes(item.path))
          .filter(customerTicketsAllowed)
          .filter(moduleVisible);
  const visibleCollaborationItems = productOnlyMode ? [] : itemsCollaboration;
  const visibleSettingsItems = [
    ...itemsSettings.filter(item => item.path === '/crm/products'),
    ...(!productOnlyMode && !isRestrictedSupportUser
      ? itemsSettings.filter(item => item.path === '/crm/departments')
      : []),
    ...(canAccessEnterpriseUserManagement
      ? itemsSettings.filter(item => item.path === '/crm/system-user-management')
      : []),
  ];

  const { agileItems, collaborationItems, manageItems, appItems } = groupSidebarItems({
    itemsMain,
    roleFilteredPrimaryWorkItems,
    roleFilteredSecondaryWorkItems,
    visibleCollaborationItems,
    visibleSettingsItems,
  });

  // Until product access is verified only instance-level administration (if any) is offered.
  const sections: SidebarSection[] = !navigationReady
    ? canAccessEnterpriseUserManagement
      ? [
          {
            id: 'manage',
            title: t('sidebar.sections.administration'),
            items: itemsSettings.filter(item => item.path === '/crm/system-user-management'),
          },
        ]
      : []
    : [
        { id: 'workspace', title: t('sidebar.sections.workspace'), items: productOnlyMode ? [] : itemsMain },
        { id: 'agile', title: t('sidebar.sections.workManagement'), items: agileItems },
        { id: 'collaborate', title: t('sidebar.sections.collaboration'), items: collaborationItems },
        { id: 'apps', title: t('sidebar.sections.tools'), items: appItems, collapsible: true },
        { id: 'manage', title: t('sidebar.sections.administration'), items: manageItems },
      ].filter(section => section.items.length > 0);

  return { sections, appItems, navigationReady };
}
