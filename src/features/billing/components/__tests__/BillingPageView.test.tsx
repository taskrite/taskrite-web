import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { BillingPageView } from '../BillingPageView';
import type { BillingOverview } from '../../types';
import { formatUsagePercent, usagePercent, usageTone } from '../../utils/billingViewModel';
jest.mock('@/config/deployment', () => ({ isSaaSDeployment: true }));
const overview: BillingOverview = {
  accountId: 11,
  accountName: 'Design workspace',
  deploymentType: 'SaaS',
  planCode: 'free',
  planName: 'Free',
  subscriptionStatus: 'active',
  priceMonthlyDecimal: 0,
  currency: 'TRY',
  billingPeriod: 'Monthly',
  usage: [
    { metricKey: 'MaxUsers', usedValue: 9, limitValue: 10 },
    { metricKey: 'MaxProducts', usedValue: 2, limitValue: 3 },
    { metricKey: 'StorageMb', usedValue: 1, limitValue: 512 },
    { metricKey: 'MaxDepartments', usedValue: 0, limitValue: 0 },
  ],
  features: ['Core', 'MaxUsers', 'MaxProducts', 'MaxColumns', 'StorageMb', 'MaxUploadFileMb', 'CustomerTickets'].map(
    (featureKey, index) => ({ featureKey, isEnabled: true, limitValue: index ? index * 13 : null }),
  ),
  availablePlans: [
    { code: 'free', name: 'Free', priceMonthlyDecimal: 0, currency: 'TRY' },
    { code: 'premium', name: 'Premium', priceMonthlyDecimal: 100, currency: 'TRY' },
  ],
};
const refresh = jest.fn();
function page(props: Partial<React.ComponentProps<typeof BillingPageView>> = {}) {
  return (
    <BillingPageView
      theme="light"
      locale="en"
      overview={overview}
      isLoading={false}
      error={null}
      canManageBilling
      currentAccountName="Design workspace"
      onRefresh={refresh}
      {...props}
    />
  );
}
beforeEach(() => refresh.mockClear());
test('Free subscription uses backend currency, status and price without payment actions', () => {
  render(page());
  expect(screen.getByRole('heading', { name: 'Billing' })).toBeInTheDocument();
  const subscription = screen.getByRole('region', { name: 'Current subscription' });
  expect(within(subscription).getByText('Free')).toBeInTheDocument();
  expect(within(subscription).getByText(/TRY/)).toHaveTextContent('0.00');
  expect(within(subscription).getByText('Active')).toBeInTheDocument();
  expect(within(subscription).getByText('No billing required')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /upgrade|checkout|payment|switch/i })).not.toBeInTheDocument();
  expect(screen.queryByText('Premium')).not.toBeInTheDocument();
  expect(screen.queryByText(/next billing/i)).not.toBeInTheDocument();
});
test('usage displays four metrics, actual progress and textual limit states', () => {
  render(page());
  const usage = screen.getByRole('region', { name: 'Workspace usage' });
  expect(within(usage).getAllByRole('progressbar')).toHaveLength(4);
  expect(within(usage).getByRole('progressbar', { name: 'Members' })).toHaveAttribute('aria-valuenow', '90');
  expect(within(usage).getByText('Approaching limit')).toBeInTheDocument();
  expect(within(usage).getByText('Limit reached')).toBeInTheDocument();
  expect(within(usage).getByText('0.2%')).toBeInTheDocument();
});
test.each([
  [{ usedValue: 0, limitValue: 0 }, 100, 'danger'],
  [{ usedValue: 4, limitValue: 3 }, 100, 'danger'],
  [{ usedValue: 0, limitValue: 10 }, 0, 'success'],
  [{ usedValue: 89.9, limitValue: 100 }, 89.9, 'success'],
  [{ usedValue: 90, limitValue: 100 }, 90, 'warning'],
  [{ usedValue: 100, limitValue: null }, 0, 'info'],
  [{ usedValue: 100, limitValue: 0, isUnlimited: true, isExceeded: true }, 0, 'info'],
] as const)('quota math: %j', (usage, percent, tone) => {
  expect(usagePercent(usage)).toBeCloseTo(percent);
  expect(usageTone(usage)).toBe(tone);
});
test('very small positive usage never rounds to zero', () => {
  expect(formatUsagePercent({ usedValue: 1, limitValue: 10000 }, 'en')).toBe('<0.1%');
  expect(formatUsagePercent({ usedValue: 1, limitValue: 10000 }, 'tr')).toBe('<%0,1');
});
test('unlimited usage has no misleading progress bar; absent metrics are unavailable', () => {
  render(page({ overview: { ...overview, usage: [{ metricKey: 'MaxUsers', usedValue: 300, limitValue: null }] } }));
  const usage = screen.getByRole('region', { name: 'Workspace usage' });
  expect(within(usage).queryByRole('progressbar')).not.toBeInTheDocument();
  expect(within(usage).getAllByText('Not available')).toHaveLength(3);
  expect(within(usage).getAllByText(/Unlimited/).length).toBeGreaterThan(0);
});
test('feature expansion and collapse reveal only backend features and limits', () => {
  render(page());
  expect(screen.queryByText('Customer support tickets')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'View all features' }));
  expect(screen.getByRole('button', { name: 'Show fewer features' })).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByText('Customer support tickets')).toBeInTheDocument();
  expect(screen.getByText('Board columns')).toBeInTheDocument();
  expect(screen.getByText('39')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Show fewer features' }));
  expect(screen.queryByText('Customer support tickets')).not.toBeInTheDocument();
});
test('billing history uses a compact empty state without an empty table', () => {
  render(page());
  expect(screen.getByText(/No payments yet/)).toBeInTheDocument();
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
});
test('real history retains amounts and allows only safe available invoice links', () => {
  render(
    page({
      overview: {
        ...overview,
        paymentHistory: [
          {
            id: 1,
            amount: 72,
            currency: 'EUR',
            status: 'paid',
            paymentDate: '2026-11-01T12:00:00Z',
            invoiceAvailable: true,
            invoiceUrl: '/invoices/1',
          },
          {
            id: 2,
            amount: 15,
            currency: 'TRY',
            status: 'pending',
            invoiceAvailable: true,
            invoiceUrl: 'javascript:alert(1)',
          },
        ],
      },
    }),
  );
  expect(screen.getByRole('table')).toHaveTextContent('EUR');
  expect(screen.getByRole('link', { name: 'View invoice' })).toHaveAttribute('href', '/invoices/1');
  expect(screen.getAllByRole('link')).toHaveLength(1);
});
test('loading, error retry and refresh preserve existing successful data', () => {
  const view = render(page({ overview: null, isLoading: true }));
  expect(screen.getByRole('status')).toHaveAccessibleName('Loading billing information…');
  view.rerender(page({ isLoading: true }));
  expect(screen.getByRole('heading', { name: 'Free' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Refreshing…' })).toBeDisabled();
  view.rerender(page({ error: 'HTTP 500' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Unable to load billing information');
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('heading', { name: 'Free' })).toBeInTheDocument();
});
test('permission denial hides all financial information, even with cached overview', () => {
  render(page({ canManageBilling: false }));
  expect(screen.getByRole('alert')).toHaveTextContent('Only the workspace owner');
  expect(screen.queryByRole('region', { name: 'Current subscription' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Refresh' })).not.toBeInTheDocument();
});
test('Turkish localization and dark surfaces use existing theme infrastructure', () => {
  render(page({ theme: 'dark', locale: 'tr' }));
  expect(screen.getByRole('heading', { name: 'Faturalandırma' })).toBeInTheDocument();
  expect(screen.getByText('Faturalandırma gerekmez')).toBeInTheDocument();
  expect(screen.getByText('%0,2')).toBeInTheDocument();
  // Surfaces follow the theme through design tokens (the .dark class on <html>), not per-component branches.
  expect(screen.getByRole('region', { name: 'Mevcut abonelik' })).toHaveClass('bg-tr-surface');
});
test('future paid state never claims that billing is unnecessary', () => {
  render(
    page({
      overview: {
        ...overview,
        planCode: 'future',
        planName: 'Future plan',
        priceMonthlyDecimal: 150,
        subscriptionStatus: 'past_due',
      },
    }),
  );
  expect(screen.getByText('Past due')).toBeInTheDocument();
  expect(screen.queryByText('No billing required')).not.toBeInTheDocument();
  expect(screen.getByText('No payment records are available.')).toBeInTheDocument();
});
test('empty data shows subscription empty state', () => {
  render(page({ overview: null }));
  expect(screen.getByText(/No subscription information/)).toBeInTheDocument();
});
