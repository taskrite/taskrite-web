import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import DeliveryControl from '../DeliveryControl';
import { fetchDeliveryControl, DeliveryData, DeliveryItem } from '../../api/deliveryControlApi';
import { notifyWorkspaceAuthorizationChanged } from '@/lib/auth/workspaceAuthorizationEvents';

const mockNavigate = jest.fn();
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { userId: 7 } }) }));
let mockProduct = 10;
jest.mock('react-router-dom', () => ({
  useLocation: () => ({ pathname: '/crm/delivery-control', search: '' }),
  useNavigate: () => mockNavigate,
}));
jest.mock('@/context/ProductContext', () => ({
  useProduct: () => ({ currentProductId: mockProduct, currentProduct: 'Product' }),
}));
jest.mock('@/context/LanguageContext', () => {
  const t = require('@/i18n').getT('en');
  return { useI18n: () => ({ locale: 'en', t }) };
});
jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
jest.mock('@/context/WorkspaceExperienceContext', () => ({
  useWorkspaceExperience: () => ({ productRoleName: 'Product Owner' }),
}));
jest.mock('@/components/ui/UserAvatar', () => () => <span />);
jest.mock('../../api/deliveryControlApi', () => ({ fetchDeliveryControl: jest.fn() }));

const work = (id: number, type: 'Task' | 'Ticket', minutes: number): DeliveryItem => ({
  id,
  workType: type,
  title: `${type} ${id}`,
  assignee: 'Owner',
  department: '',
  priority: 'medium',
  status: 'open',
  signals: minutes < 0 ? ['overdue'] : ['dueSoon'],
  primarySignal: minutes < 0 ? 'overdue' : 'dueSoon',
  remainingMinutes: minutes,
  riskLevel: 'Low',
  riskReason: '',
  riskReasonType: type === 'Ticket' && minutes < 0 ? 'SLA_BREACHED' : '',
});
const task = work(1, 'Task', -10);
const ticket = work(1, 'Ticket', -5);
const upcoming = work(2, 'Task', 3000);
const soon = work(2, 'Ticket', 60);
const fixture = (): DeliveryData => ({
  health: 'Critical',
  summary: {
    overdueTasks: 1,
    dueSoonTasks: 1,
    slaAtRisk: 0,
    slaBreached: 1,
    unassignedCriticalWork: 0,
    activeWork: { tasks: 2, tickets: 2, total: 4 },
    atRisk: { tasks: 1, tickets: 1, total: 2 },
    dueSoon: { tasks: 1, tickets: 1, total: 2 },
    overdue: { tasks: 1, tickets: 1, total: 2 },
    blocked: { tasks: 0, tickets: 0, total: 0 },
    delayed: { tasks: 0, tickets: 0, total: 0 },
    needsReview: { tasks: 0, tickets: 0, total: 0 },
    stale: { tasks: 0, tickets: 0, total: 0 },
  },
  attention: [task, ticket, upcoming, soon],
  departments: [],
  items: { items: [task, ticket, upcoming, soon], pageNumber: 1, pageSize: 20, totalCount: 4, totalPages: 1 },
  capabilities: { authoritativeRisk: true, globalPagination: true, decisionTracking: false, followUps: false },
  evaluatedAt: '2026-11-08T12:00:00+03:00',
  tasks: { items: [task, upcoming], totalCount: 2, pageNumber: 1, pageSize: 20, totalPages: 1 },
  tickets: { items: [ticket, soon], totalCount: 2, pageNumber: 1, pageSize: 20, totalPages: 1 },
});
const table = () => screen.getByRole('table');
beforeEach(() => {
  mockProduct = 10;
  jest.clearAllMocks();
  (fetchDeliveryControl as jest.Mock).mockImplementation(async (_product, query) => {
    const result = fixture();
    if (query.signal === 'overdue') result.items.items = [task, ticket];
    if (query.signal === 'dueSoon') result.items.items = query.dueWindowDays === 1 ? [soon] : [upcoming, soon];
    if (query.dueWindowDays === 1) result.summary.dueSoon = { tasks: 0, tickets: 1, total: 1 };
    return result;
  });
});

test('KPI counts deduplicate overlapping page/attention records and filter both work types', async () => {
  render(<DeliveryControl />);
  const overdue = await screen.findByRole('button', { name: /Overdue \/ SLA breach 2/ });
  expect(screen.getByRole('button', { name: /Active work 4/ })).toBeInTheDocument();
  fireEvent.click(overdue);
  await waitFor(() =>
    expect(fetchDeliveryControl).toHaveBeenLastCalledWith(
      10,
      expect.objectContaining({ signal: 'overdue' }),
      expect.anything(),
    ),
  );
  await waitFor(() => expect(within(table()).queryByText('Task 2')).not.toBeInTheDocument());
  expect(within(table()).getByText('Task 1')).toBeInTheDocument();
  expect(within(table()).getByText('Ticket 1')).toBeInTheDocument();
  expect(within(table()).queryByText('Task 2')).not.toBeInTheDocument();
  expect(within(table()).queryByText('Ticket 2')).not.toBeInTheDocument();
  expect(overdue).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(screen.getByRole('button', { name: /Due soon 2/ }));
  await waitFor(() => expect(within(table()).getByText('Task 2')).toBeInTheDocument());
  expect(within(table()).getByText('Ticket 2')).toBeInTheDocument();
  expect(within(table()).queryByText('Task 1')).not.toBeInTheDocument();
});

test('due window changes the card and active results without classifying every future task as due soon', async () => {
  render(<DeliveryControl />);
  fireEvent.click(await screen.findByRole('button', { name: /Due soon 2/ }));
  fireEvent.click(screen.getByRole('button', { name: '24 hours' }));
  await waitFor(() => expect(screen.getByRole('button', { name: /Due soon 1/ })).toBeInTheDocument());
  await waitFor(() => expect(within(table()).queryByText('Task 2')).not.toBeInTheDocument());
  expect(within(table()).getByText('Ticket 2')).toBeInTheDocument();
});

test('comment action reuses the drawer with an explicit intent and no fake follow-up write', async () => {
  render(<DeliveryControl />);
  const inspector = await screen.findByRole('complementary');
  fireEvent.click(within(inspector).getByRole('button', { name: 'Add comment' }));
  expect(mockNavigate).toHaveBeenCalledWith(
    expect.objectContaining({ search: expect.stringContaining('deliveryAction=comment') }),
    expect.objectContaining({
      state: expect.objectContaining({ deliveryContext: expect.objectContaining({ productId: 10 }) }),
    }),
  );
  // Tracked update requests are not offered, and the inspector no longer explains a missing feature.
  expect(within(inspector).queryByText(/Tracked update requests are not available/)).not.toBeInTheDocument();
  expect(within(inspector).queryByRole('button', { name: /Request update/ })).not.toBeInTheDocument();
});

test('an API failure presents retry and recovers using the real fetch', async () => {
  (fetchDeliveryControl as jest.Mock).mockRejectedValueOnce(new Error('FORBIDDEN')).mockResolvedValueOnce(fixture());
  render(<DeliveryControl />);
  const refresh = await screen.findByRole('button', { name: 'Refresh' });
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
  fireEvent.click(refresh);
  await screen.findByRole('table');
  expect(fetchDeliveryControl).toHaveBeenCalledTimes(2);
});

test('a late previous-product response cannot overwrite the current product', async () => {
  let finish!: (value: DeliveryData) => void;
  (fetchDeliveryControl as jest.Mock).mockImplementationOnce(
    () =>
      new Promise(resolve => {
        finish = resolve;
      }),
  );
  const view = render(<DeliveryControl />);
  mockProduct = 20;
  view.rerender(<DeliveryControl />);
  await screen.findByRole('table');
  const old = fixture();
  old.items.items = [work(999, 'Task', 20)];
  old.attention = [];
  await act(async () => {
    finish(old);
  });
  await waitFor(() => expect(within(table()).queryByText('Task 999')).not.toBeInTheDocument());
});

test('a valid selection survives filtering; an excluded selection clears without opening another item', async () => {
  render(<DeliveryControl />);
  await screen.findByRole('table');
  fireEvent.click(within(table()).getByRole('button', { name: 'Ticket 1' }));
  expect(within(screen.getByRole('complementary')).getByRole('heading', { name: 'Ticket 1' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Overdue \/ SLA breach 2/ }));
  await screen.findByRole('table');
  expect(within(screen.getByRole('complementary')).getByRole('heading', { name: 'Ticket 1' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Due soon 2/ }));
  await screen.findByText(/selected work is no longer in this view/);
  expect(within(screen.getByRole('complementary')).queryByRole('button', { name: 'Open ticket' })).toBeNull();
});

test('authorization invalidation removes the current snapshot immediately and rejects stale responses', async () => {
  render(<DeliveryControl />);
  await screen.findByRole('table');
  let finish!: (value: DeliveryData) => void;
  (fetchDeliveryControl as jest.Mock).mockImplementationOnce(
    () =>
      new Promise(resolve => {
        finish = resolve;
      }),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
  await waitFor(() => expect(finish).toBeDefined());
  (fetchDeliveryControl as jest.Mock).mockRejectedValueOnce(new Error('Forbidden'));
  act(() => notifyWorkspaceAuthorizationChanged(10));
  expect(screen.queryByRole('table')).toBeNull();
  expect(screen.queryByText('Task 1')).toBeNull();
  await act(async () => finish(fixture()));
  expect(screen.queryByRole('table')).toBeNull();
});
