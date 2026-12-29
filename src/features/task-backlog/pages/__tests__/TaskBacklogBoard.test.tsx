import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import {
  fetchAllSprintsForProduct,
  fetchTaskSummariesForProduct,
  fetchTaskSummaryPage,
} from '@/features/task-management';
import { authFetch } from '@/lib/api/apiClient';
import TaskBacklogList from '../TaskBacklogList';

const mockProduct = { currentProduct: 'Alpha', currentProductId: 1, currentAccountId: 1 };
const mockNavigate = jest.fn();
const mockLocation = { pathname: '/crm/task-backlog', search: '' };
jest.mock('react-router-dom', () => ({ useNavigate: () => mockNavigate, useLocation: () => mockLocation }));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { userId: 7 } }) }));
jest.mock('@/context/ProductContext', () => ({ useProduct: () => mockProduct }));
jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
jest.mock('@/context/LanguageContext', () => ({ useI18n: () => ({ locale: 'en' }) }));
jest.mock('@/context/NotificationContext', () => ({ useNotification: () => ({ addNotification: jest.fn() }) }));
jest.mock('@/context/ChatHubContext', () => ({
  useChatHub: () => ({ connection: { on: jest.fn(), off: jest.fn() }, isConnected: true }),
}));
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
jest.mock('@/lib/realtime/productGroupSubscription', () => ({ acquireProductGroup: () => () => undefined }));
jest.mock('@/features/task-management/pages/TaskManagement', () => () => null);
jest.mock('@/components/ui/DatePicker', () => ({ DateInput: () => null }));
jest.mock('@/features/task-management', () => ({
  fetchTaskSummariesForProduct: jest.fn(),
  fetchAllSprintsForProduct: jest.fn(),
  fetchTaskSummaryPage: jest.fn(),
  formatDateSafe: (value: string) => value,
  getColumnStatusLabel: () => '',
  workflowStatusLabel: () => 'To do',
  updateTaskSprints: jest.fn(),
  createSprint: jest.fn(),
}));

const task = (id: number, title: string, sprintId: number | null, extra: object = {}) => ({
  id,
  title,
  sprintId,
  priority: 'high',
  storyPoints: 3,
  assignee: 'Deniz Kaya',
  ...extra,
});

beforeEach(() => {
  jest.clearAllMocks();
  mockLocation.search = '';
  (authFetch as jest.Mock).mockResolvedValue({ ok: true, json: async () => [] });
  (fetchTaskSummariesForProduct as jest.Mock).mockResolvedValue([]);
  (fetchAllSprintsForProduct as jest.Mock).mockResolvedValue([
    {
      id: 14,
      name: 'Sprint 14',
      status: 'active',
      startDate: '2026-11-23',
      endDate: '2026-12-06',
      goal: 'Ship wallet payments',
    },
    { id: 15, name: 'Sprint 15', status: 'planned', startDate: '2026-12-07', endDate: '2026-12-21' },
  ]);
  (fetchTaskSummaryPage as jest.Mock).mockImplementation(async (_product: number, options: { sprintId: number }) => {
    const items =
      options.sprintId === 14
        ? [task(1, 'Apple Pay integration', 14), task(2, 'Invoice template', 14, { storyPoints: null })]
        : options.sprintId === 15
          ? []
          : [task(3, 'Coupon validation', null)];
    return { items, totalCount: items.length, totalPages: 1 };
  });
});

// Data loads asynchronously; under a full parallel run the default 1 s wait is too short.
const SLOW = { timeout: 5000 };

test('sprints are collapsible sections of one board with aligned columns, goal and sprint actions', async () => {
  render(<TaskBacklogList />);
  const active = await screen.findByRole('region', { name: 'Sprint 14' }, SLOW);
  expect(await within(active).findByText('Apple Pay integration', {}, SLOW)).toBeInTheDocument();
  expect(within(active).getByText('Ship wallet payments')).toBeInTheDocument();
  expect(within(active).getByText('0/3 SP')).toBeInTheDocument();
  expect(within(active).getByText('1 unestimated')).toBeInTheDocument();
  expect(within(active).getByRole('button', { name: 'Complete' })).toBeInTheDocument();
  expect(document.querySelectorAll('.backlog-board')).toHaveLength(1);
  expect(screen.getByText('2 sprints · 3 tasks')).toBeInTheDocument();

  const planned = screen.getByRole('region', { name: 'Sprint 15' });
  const plannedToggle = within(planned).getByRole('button', { name: 'Show or hide Sprint 15' });
  expect(plannedToggle).toHaveAttribute('aria-expanded', 'false');
  expect(within(planned).getByRole('button', { name: 'Start' })).toBeInTheDocument();

  fireEvent.click(within(active).getByRole('button', { name: 'Show or hide Sprint 14' }));
  expect(within(active).queryByText('Apple Pay integration')).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'Expand all' }));
  expect(plannedToggle).toHaveAttribute('aria-expanded', 'true');
  expect(await within(planned).findByText('Drag tasks here or use “Move” on a task', {}, SLOW)).toBeInTheDocument();
  expect(await within(active).findByText('Apple Pay integration', {}, SLOW)).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Collapse all' }));
  expect(document.querySelectorAll('.backlog-row')).toHaveLength(0);
});

test('clear filters appears only when a filter is active and resets the URL in one navigation', async () => {
  render(<TaskBacklogList />);
  await screen.findByRole('region', { name: 'Sprint 14' }, SLOW);
  expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull();
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'apple' } });
  mockNavigate.mockClear();
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(mockNavigate).toHaveBeenCalledTimes(1);
  expect(mockNavigate.mock.calls[0][0]).toEqual({ pathname: '/crm/task-backlog', search: '' });
  expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull();
});
