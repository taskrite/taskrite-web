import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { CheckoutRoute } from '../routeGuards';

// CRA's Jest 27 does not resolve react-router-dom's react-router/dom package export.
// Route primitives are the same core exports; no DOM router provider is used in this memory-router test.
jest.mock('react-router-dom', () => {
  const { TextEncoder, TextDecoder } = jest.requireActual('util');
  Object.assign(global, { TextEncoder, TextDecoder });
  return jest.requireActual('react-router');
});
jest.mock('@/config/deployment', () => ({ isEnterpriseDeployment: false }));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { userId: 7 }, authStatus: 'authenticated' }) }));
jest.mock('@/context/ProductContext', () => ({
  useProduct: () => ({
    canManageBilling: true,
    currentAccountId: 1,
    currentProductId: 9,
    loadError: null,
    accountsError: null,
    refreshProducts: jest.fn(),
    refreshAccounts: jest.fn(),
  }),
}));
jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
jest.mock('@/context/LanguageContext', () => ({ useI18n: () => ({ locale: 'en', t: (key: string) => key }) }));
jest.mock('@/context/WorkspaceExperienceContext', () => ({
  useWorkspaceExperience: () => ({ canAccessBilling: true, isLoading: false }),
}));
jest.mock('../ProductGuard', () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
jest.mock('../routeConfig', () => ({ Checkout: () => <div>Checkout mounted</div> }));

function renderCheckout() {
  render(
    <MemoryRouter initialEntries={['/crm/checkout']}>
      <Routes>
        <Route path="/crm/checkout" element={<CheckoutRoute />} />
        <Route path="/crm/billing" element={<div>Billing overview</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

test('Free SaaS owner deep link redirects before checkout mounts', () => {
  jest.requireMock('@/config/deployment').isEnterpriseDeployment = false;
  renderCheckout();
  expect(screen.getByText('Billing overview')).toBeInTheDocument();
  expect(screen.queryByText('Checkout mounted')).not.toBeInTheDocument();
});

test('existing Enterprise checkout route retains its current workspace guard', () => {
  jest.requireMock('@/config/deployment').isEnterpriseDeployment = true;
  renderCheckout();
  expect(screen.getByText('Checkout mounted')).toBeInTheDocument();
});
