import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { BillingRoute, CustomerTicketRoute, SupportLandingRoute, SystemUserManagementRoute } from '../routeGuards';

let mockAccess = { loading: false, hasAccess: false };
let mockInstanceAccess = { loading: false, hasAccess: false };
let mockProduct: any;
let mockWorkspace: {
  isRestrictedSupportUser: boolean;
  canAccessSmtpSettings: boolean;
  isLoading: boolean;
  accessError?: string | null;
} = { isRestrictedSupportUser: false, canAccessSmtpSettings: true, isLoading: true };
jest.mock('react-router-dom', () => {
  const { TextEncoder, TextDecoder } = jest.requireActual('util');
  Object.assign(global, { TextEncoder, TextDecoder });
  return jest.requireActual('react-router');
});
jest.mock('@/features/entitlements/hooks/useCustomerTicketPluginAccess', () => ({
  useCustomerTicketPluginAccess: () => mockAccess,
}));
jest.mock('@/hooks/useEnterpriseUserManagementAccess', () => ({
  useEnterpriseUserManagementAccess: () => mockInstanceAccess,
}));
jest.mock('@/context/WorkspaceExperienceContext', () => ({ useWorkspaceExperience: () => mockWorkspace }));
jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { userId: 7 }, authStatus: 'authenticated' }) }));
jest.mock('@/context/ProductContext', () => ({ useProduct: () => mockProduct }));
jest.mock('@/context/LanguageContext', () => ({ useI18n: () => ({ locale: 'en', t: (key: string) => key }) }));
jest.mock('../ProductGuard', () => ({
  __esModule: true,
  default: ({ children }: React.PropsWithChildren) => <>{children}</>,
}));
jest.mock('../routeConfig', () => ({
  UserManagement: () => <div>Instance user management</div>,
  Billing: () => <div>Private billing page</div>,
  CustomerTicketReporting: () => <div>Private customer report</div>,
  DashboardV2: () => <div>Authorized dashboard page</div>,
}));

beforeEach(() => {
  mockProduct = {
    currentAccountId: 1,
    currentProductId: 9,
    canManageBilling: false,
    isLoading: false,
    accountsLoading: false,
    loadError: null,
    accountsError: null,
    refreshProducts: jest.fn(),
    refreshAccounts: jest.fn(),
  };
  mockAccess = { loading: false, hasAccess: false };
  mockInstanceAccess = { loading: false, hasAccess: false };
  mockWorkspace = { isRestrictedSupportUser: false, canAccessSmtpSettings: true, isLoading: true };
});

test.each([false, true])('instance route follows explicit access rather than product CTO: %s', allowed => {
  mockInstanceAccess = { loading: false, hasAccess: allowed };
  mockWorkspace.canAccessSmtpSettings = !allowed;
  render(
    <MemoryRouter initialEntries={['/crm/system-user-management']}>
      <Routes>
        <Route path="/crm/system-user-management" element={<SystemUserManagementRoute />} />
        <Route path="/" element={<div>Workspace home</div>} />
      </Routes>
    </MemoryRouter>,
  );
  if (allowed) expect(screen.getByText('Instance user management')).toBeInTheDocument();
  else expect(screen.getByTestId('route-unavailable-permission')).toBeInTheDocument();
});

const billingTree = () => (
  <MemoryRouter initialEntries={['/crm/billing']}>
    <Routes>
      <Route path="/crm/billing" element={<BillingRoute />} />
      <Route path="/crm/products" element={<div>Product directory</div>} />
    </Routes>
  </MemoryRouter>
);

test('product managers cannot open billing without workspace ownership', () => {
  mockWorkspace = { isRestrictedSupportUser: false, canAccessSmtpSettings: true, isLoading: false };
  render(billingTree());
  expect(screen.queryByText('Private billing page')).not.toBeInTheDocument();
  expect(screen.getByText('Product directory')).toBeInTheDocument();
});

test('an owner can open billing even for an empty workspace', () => {
  mockProduct = { ...mockProduct, canManageBilling: true, currentProductId: null };
  render(billingTree());
  expect(screen.getByText('Private billing page')).toBeInTheDocument();
});

test('billing waits for ownership verification and closes immediately after revocation', () => {
  mockProduct = { ...mockProduct, canManageBilling: true, accountsLoading: true };
  const view = render(billingTree());
  expect(screen.queryByText('Private billing page')).not.toBeInTheDocument();
  mockProduct = { ...mockProduct, accountsLoading: false };
  view.rerender(billingTree());
  expect(screen.getByText('Private billing page')).toBeInTheDocument();
  mockProduct = { ...mockProduct, canManageBilling: false };
  view.rerender(billingTree());
  expect(screen.queryByText('Private billing page')).not.toBeInTheDocument();
  expect(screen.getByText('Product directory')).toBeInTheDocument();
});
const show = () =>
  render(
    <MemoryRouter>
      <CustomerTicketRoute />
    </MemoryRouter>,
  );

test('pending workspace stays fail-closed, then settled denied entitlement shows unavailable', () => {
  const view = show();
  expect(screen.queryByText('Private customer report')).not.toBeInTheDocument();
  expect(screen.getAllByRole('status').length).toBeGreaterThan(0);
  mockWorkspace.isLoading = false;
  view.rerender(
    <MemoryRouter>
      <CustomerTicketRoute />
    </MemoryRouter>,
  );
  expect(screen.getByText('Customer portal unavailable')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Back to workspace' })).toHaveAttribute('href', '/');
  expect(screen.queryByText('Private customer report')).not.toBeInTheDocument();
});
test('permission lookup keeps private report hidden until its result arrives', () => {
  mockAccess = { loading: true, hasAccess: false };
  show();
  expect(screen.queryByTestId('customer-portal-unavailable')).not.toBeInTheDocument();
  expect(screen.queryByText('Private customer report')).not.toBeInTheDocument();
});
test('an enabled feature still requires the workspace authorization gate', () => {
  mockAccess = { loading: false, hasAccess: true };
  mockWorkspace = { isLoading: false, isRestrictedSupportUser: false, canAccessSmtpSettings: false };
  show();
  expect(screen.getByTestId('customer-portal-unavailable')).toBeInTheDocument();
  expect(screen.queryByText('Private customer report')).not.toBeInTheDocument();
});
test('authorized settled scope renders the report', () => {
  mockAccess = { loading: false, hasAccess: true };
  mockWorkspace.isLoading = false;
  show();
  expect(screen.getByText('Private customer report')).toBeInTheDocument();
});

test('permission revoke removes an already admitted report', () => {
  mockAccess = { loading: false, hasAccess: true };
  mockWorkspace.isLoading = false;
  const view = show();
  expect(screen.getByText('Private customer report')).toBeInTheDocument();
  mockWorkspace.canAccessSmtpSettings = false;
  view.rerender(
    <MemoryRouter>
      <CustomerTicketRoute />
    </MemoryRouter>,
  );
  expect(screen.queryByText('Private customer report')).not.toBeInTheDocument();
  expect(screen.getByTestId('customer-portal-unavailable')).toBeInTheDocument();
});

test('failed authorization lookup removes an already admitted report', () => {
  mockAccess = { loading: false, hasAccess: true };
  mockWorkspace.isLoading = false;
  const view = show();
  mockWorkspace.accessError = 'Synthetic network failure';
  view.rerender(
    <MemoryRouter>
      <CustomerTicketRoute />
    </MemoryRouter>,
  );
  expect(screen.queryByText('Private customer report')).not.toBeInTheDocument();
  expect(screen.getByText('Workspace access could not be verified')).toBeInTheDocument();
});

test('Other can open Dashboard after workspace authorization settles', () => {
  mockWorkspace = { isRestrictedSupportUser: true, canAccessSmtpSettings: false, isLoading: false };
  render(
    <MemoryRouter>
      <SupportLandingRoute />
    </MemoryRouter>,
  );
  expect(screen.getByText('Authorized dashboard page')).toBeInTheDocument();
});

test('Dashboard still waits for authorization and fails closed on lookup errors', () => {
  mockWorkspace = { isRestrictedSupportUser: true, canAccessSmtpSettings: false, isLoading: true };
  const view = render(
    <MemoryRouter>
      <SupportLandingRoute />
    </MemoryRouter>,
  );
  expect(screen.queryByText('Authorized dashboard page')).not.toBeInTheDocument();
  mockWorkspace = { ...mockWorkspace, isLoading: false, accessError: 'Synthetic failure' };
  view.rerender(
    <MemoryRouter>
      <SupportLandingRoute />
    </MemoryRouter>,
  );
  expect(screen.queryByText('Authorized dashboard page')).not.toBeInTheDocument();
  expect(screen.getByText('Workspace access could not be verified')).toBeInTheDocument();
});
