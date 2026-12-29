import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { RouteRecoveryBoundary } from '../RouteRecoveryBoundary';
import { resetSessionScope } from '@/lib/auth/sessionScope';
import { clearClientDiagnostics, readClientDiagnostics } from '@/lib/diagnostics/clientDiagnostics';
let mockAccount = 1,
  mockProduct = 10,
  mockUser = 1,
  mockLocation = 'initial';
jest.mock('react-router-dom', () => ({ useLocation: () => ({ key: mockLocation }) }));
jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ user: { userId: mockUser }, authStatus: 'authenticated' }),
}));
jest.mock('@/context/ProductContext', () => ({
  useProduct: () => ({ currentAccountId: mockAccount, currentProductId: mockProduct }),
}));
jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
jest.mock('@/context/LanguageContext', () => ({ useI18n: () => ({ locale: 'en' }) }));
let mockFail = true;
function Child() {
  if (mockFail) throw Error('private-content');
  return <p>Current scope</p>;
}
let spy: jest.SpyInstance;
beforeEach(() => {
  mockAccount = 1;
  mockProduct = 10;
  mockUser = 1;
  mockLocation = 'initial';
  mockFail = true;
  clearClientDiagnostics();
  spy = jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => spy.mockRestore());

test.each(['account', 'product', 'user', 'navigation', 'session'])(
  'real %s key resets the failed route and never emits scope IDs',
  change => {
    const view = render(
      <RouteRecoveryBoundary>
        <Child />
      </RouteRecoveryBoundary>,
    );
    expect(screen.getByRole('alert')).toBeInTheDocument();
    mockFail = false;
    if (change === 'account') mockAccount = 987654321;
    if (change === 'product') mockProduct = 987654321;
    if (change === 'user') mockUser = 987654321;
    if (change === 'navigation') mockLocation = 'private-route';
    if (change === 'session') act(() => resetSessionScope());
    view.rerender(
      <RouteRecoveryBoundary>
        <Child />
      </RouteRecoveryBoundary>,
    );
    expect(screen.getByText('Current scope')).toBeInTheDocument();
    expect(JSON.stringify(readClientDiagnostics())).not.toMatch(/987654321|private/);
  },
);

test('ordinary rerenders do not repeatedly retry a failed screen', () => {
  const view = render(
    <RouteRecoveryBoundary>
      <Child />
    </RouteRecoveryBoundary>,
  );
  mockFail = false;
  view.rerender(
    <RouteRecoveryBoundary>
      <Child />
    </RouteRecoveryBoundary>,
  );
  expect(screen.getByRole('alert')).toBeInTheDocument();
});
