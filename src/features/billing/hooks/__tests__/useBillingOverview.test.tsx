import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useBillingOverview } from '../useBillingOverview';
import { fetchAccountEntitlements, fetchBillingOverview } from '../../api/billingApi';
let mockProduct: any;
jest.mock('@/context/ProductContext', () => ({ useProduct: () => mockProduct }));
jest.mock('@/config/deployment', () => ({ isSaaSDeployment: true }));
jest.mock('../../api/billingApi', () => ({
  fetchAccountEntitlements: jest.fn(),
  fetchBillingOverview: jest.fn(),
  changeBillingPlan: jest.fn(),
}));

function Probe({ shared = false }: { shared?: boolean }) {
  const state = useBillingOverview({ entitlementsOnly: shared });
  return (
    <>
      <output data-testid="overview">{JSON.stringify(state.overview)}</output>
      <button onClick={() => void state.refresh()}>Refresh</button>
      <output data-testid="error">{state.error}</output>
    </>
  );
}
beforeEach(() => {
  jest.clearAllMocks();
  mockProduct = {
    currentAccountId: 11,
    currentProductId: 101,
    canManageBilling: false,
    accountsLoading: false,
    isLoading: false,
  };
  (fetchAccountEntitlements as jest.Mock).mockResolvedValue({
    accountId: 11,
    features: [{ featureKey: 'tasks', isEnabled: true }],
    usage: [],
  });
  (fetchBillingOverview as jest.Mock).mockResolvedValue({
    accountId: 11,
    priceMonthlyDecimal: 99,
    paymentHistory: [{ invoiceId: 'private-invoice' }],
  });
});

test('a non-owner never requests the private billing API', async () => {
  render(<Probe />);
  await act(async () => {});
  expect(fetchBillingOverview).not.toHaveBeenCalled();
  expect(fetchAccountEntitlements).not.toHaveBeenCalled();
  expect(screen.getByTestId('overview')).toHaveTextContent('null');
});

test('shared feature checks use the safe entitlements API for non-owners', async () => {
  render(<Probe shared />);
  await waitFor(() => expect(screen.getByTestId('overview')).toHaveTextContent('tasks'));
  expect(fetchAccountEntitlements).toHaveBeenCalledTimes(1);
  expect(fetchBillingOverview).not.toHaveBeenCalled();
  expect(screen.getByTestId('overview')).not.toHaveTextContent('priceMonthlyDecimal');
});

test('a verified owner can load financial details', async () => {
  mockProduct = { ...mockProduct, canManageBilling: true };
  render(<Probe />);
  await waitFor(() => expect(screen.getByTestId('overview')).toHaveTextContent('private-invoice'));
  expect(fetchBillingOverview).toHaveBeenCalledTimes(1);
});

test('ownership revocation removes financial details immediately', async () => {
  mockProduct = { ...mockProduct, canManageBilling: true };
  const view = render(<Probe />);
  await waitFor(() => expect(screen.getByTestId('overview')).toHaveTextContent('private-invoice'));
  mockProduct = { ...mockProduct, canManageBilling: false };
  view.rerender(<Probe />);
  expect(screen.getByTestId('overview')).toHaveTextContent('null');
});

test('a previous workspace response cannot disclose financial data after switching accounts', async () => {
  let resolve!: (value: unknown) => void;
  mockProduct = { ...mockProduct, canManageBilling: true };
  (fetchBillingOverview as jest.Mock).mockImplementation(
    () =>
      new Promise(done => {
        resolve = done;
      }),
  );
  const view = render(<Probe />);
  await waitFor(() => expect(resolve).toBeDefined());
  mockProduct = { ...mockProduct, currentAccountId: 22, currentProductId: 202, canManageBilling: false };
  view.rerender(<Probe />);
  await act(async () => resolve({ accountId: 11, paymentHistory: [{ invoiceId: 'previous-private-invoice' }] }));
  expect(screen.getByTestId('overview')).toHaveTextContent('null');
});

test('refresh preserves successful data and ignores out-of-order requests', async () => {
  mockProduct = { ...mockProduct, canManageBilling: true };
  render(<Probe />);
  await waitFor(() => expect(screen.getByTestId('overview')).toHaveTextContent('private-invoice'));
  let resolveFirst!: (value: unknown) => void;
  let resolveLast!: (value: unknown) => void;
  (fetchBillingOverview as jest.Mock)
    .mockImplementationOnce(
      () =>
        new Promise(done => {
          resolveFirst = done;
        }),
    )
    .mockImplementationOnce(
      () =>
        new Promise(done => {
          resolveLast = done;
        }),
    );
  fireEvent.click(screen.getByText('Refresh'));
  expect(screen.getByTestId('overview')).toHaveTextContent('private-invoice');
  fireEvent.click(screen.getByText('Refresh'));
  await act(async () => resolveLast({ accountId: 11, planName: 'Latest' }));
  await act(async () => resolveFirst({ accountId: 11, planName: 'Obsolete' }));
  expect(screen.getByTestId('overview')).toHaveTextContent('Latest');
  expect(screen.getByTestId('overview')).not.toHaveTextContent('Obsolete');
});
test('a failed refresh preserves previous financial data and displays a safe error', async () => {
  mockProduct = { ...mockProduct, canManageBilling: true };
  render(<Probe />);
  await waitFor(() => expect(screen.getByTestId('overview')).toHaveTextContent('private-invoice'));
  (fetchBillingOverview as jest.Mock).mockRejectedValueOnce(
    Object.assign(new Error('fixture diagnostic'), { status: 500 }),
  );
  fireEvent.click(screen.getByText('Refresh'));
  await waitFor(() =>
    expect(screen.getByTestId('error')).toHaveTextContent(
      'The server could not complete the action. Please try again later.',
    ),
  );
  expect(screen.getByTestId('error')).not.toHaveTextContent('fixture diagnostic');
  expect(screen.getByTestId('overview')).toHaveTextContent('private-invoice');
});
test('a response after unmount cannot update a later mounted workspace', async () => {
  mockProduct = { ...mockProduct, canManageBilling: true };
  let resolve!: (value: unknown) => void;
  (fetchBillingOverview as jest.Mock).mockImplementationOnce(
    () =>
      new Promise(done => {
        resolve = done;
      }),
  );
  const view = render(<Probe />);
  await waitFor(() => expect(resolve).toBeDefined());
  view.unmount();
  mockProduct = { ...mockProduct, currentAccountId: 22 };
  (fetchBillingOverview as jest.Mock).mockResolvedValue({ accountId: 22, planName: 'New workspace' });
  render(<Probe />);
  await act(async () => resolve({ accountId: 11, planName: 'Previous workspace' }));
  await waitFor(() => expect(screen.getByTestId('overview')).toHaveTextContent('New workspace'));
});

test.each([
  [401, 'Your session could not be verified. Please sign in again.'],
  [403, "You don't have permission to manage billing."],
])('a server %s clears previously cached financial data', async (status, message) => {
  mockProduct = { ...mockProduct, canManageBilling: true };
  render(<Probe />);
  await waitFor(() => expect(screen.getByTestId('overview')).toHaveTextContent('private-invoice'));
  (fetchBillingOverview as jest.Mock).mockRejectedValueOnce(Object.assign(new Error('fixture diagnostic'), { status }));
  fireEvent.click(screen.getByText('Refresh'));
  await waitFor(() => expect(screen.getByTestId('error')).toHaveTextContent(message));
  expect(screen.getByTestId('error')).not.toHaveTextContent('fixture diagnostic');
  expect(screen.getByTestId('overview')).toHaveTextContent('null');
});
