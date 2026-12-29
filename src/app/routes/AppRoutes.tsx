import type React from 'react';
import { Route, Routes } from 'react-router-dom';
import { CallPage } from '@/features/voice-calls/components/CallUI';
import { DepartmentDirectoryRoute, ProductDirectoryRoute } from './directoryRoutes';
import ProductGuard from './ProductGuard';
import {
  CalendarPlanner,
  Clockwork,
  DeliveryControl,
  GitLabPage,
  GroupChatPage,
  Preferences,
  Profile,
  TaskBacklogList,
  TaskManagement,
  TaskWorkspacePage,
  Todos,
} from './routeConfig';
import {
  BillingRoute,
  CheckoutRoute,
  CustomerTicketRoute,
  DashboardV2PreviewRoute,
  RestrictedSupportRedirect,
  RouteUnavailable,
  SupportLandingRoute,
  SystemUserManagementRoute,
} from './routeGuards';
import SupportTicketsRoute from './supportTicketsRoute';

/** A page that needs a selected product the person may open. */
const productPage = (page: React.ReactElement) => <ProductGuard>{page}</ProductGuard>;

/** A product page that is closed to people who only have access to support tickets. */
const memberPage = (page: React.ReactElement) => (
  <RestrictedSupportRedirect>{productPage(page)}</RestrictedSupportRedirect>
);

/** Every page of the signed-in workspace. */
export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<SupportLandingRoute />} />
      <Route path="dashboard" element={<SupportLandingRoute />} />
      <Route path="crm/dashboard-v2" element={<DashboardV2PreviewRoute />} />
      <Route path="crm/clockwork" element={memberPage(<Clockwork />)} />
      <Route path="crm/todos" element={productPage(<Todos />)} />
      <Route path="crm/task-management" element={memberPage(<TaskManagement />)} />
      <Route path="crm/task/:taskKey" element={memberPage(<TaskWorkspacePage />)} />
      <Route path="crm/products/:productId/tasks/:taskId" element={memberPage(<TaskWorkspacePage />)} />
      <Route path="crm/delivery-control" element={memberPage(<DeliveryControl />)} />
      <Route path="crm/calendar" element={productPage(<CalendarPlanner />)} />
      <Route path="crm/task-backlog" element={memberPage(<TaskBacklogList />)} />
      <Route path="crm/gitlab/*" element={memberPage(<GitLabPage />)} />
      <Route path="crm/support-tickets" element={productPage(<SupportTicketsRoute />)} />
      <Route path="crm/support-tickets/:ticketId" element={productPage(<SupportTicketsRoute />)} />
      <Route path="crm/customer-ticket-reporting" element={<CustomerTicketRoute />} />
      <Route path="product-management" element={<ProductDirectoryRoute />} />
      <Route path="crm/products" element={<ProductDirectoryRoute />} />
      <Route path="crm/products/:productId" element={<ProductDirectoryRoute />} />
      <Route path="crm/billing" element={<BillingRoute />} />
      <Route path="crm/checkout" element={<CheckoutRoute />} />
      <Route path="crm/departments" element={memberPage(<DepartmentDirectoryRoute />)} />
      <Route
        path="crm/products/:workspaceProductId/departments/:departmentId"
        element={memberPage(<DepartmentDirectoryRoute />)}
      />
      <Route path="crm/system-user-management" element={<SystemUserManagementRoute />} />
      <Route path="crm/chat" element={productPage(<GroupChatPage />)} />
      <Route path="calls/:callId" element={productPage(<CallPage />)} />
      <Route path="crm/profile" element={productPage(<Profile />)} />
      <Route path="crm/preferences" element={productPage(<Preferences />)} />
      <Route path="*" element={<RouteUnavailable reason="notFound" />} />
    </Routes>
  );
}
