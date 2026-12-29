import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import {
  fetchAllSprintsForProduct,
  fetchTaskSummariesForProduct,
  fetchTaskSummaryPage,
} from '@/features/task-management';
import { authFetch } from '@/lib/api/apiClient';
import TaskBacklogList from '../TaskBacklogList';

const mockProduct = { currentProduct: 'Alpha', currentProductId: 1, currentAccountId: 1 };
const mockUser = { userId: 7 };
const mockNavigate = jest.fn();
const mockLocation = { pathname: '/crm/task-backlog', search: '' };
const mockConnection = { on: jest.fn(), off: jest.fn() };
const mockNotify = jest.fn();
jest.mock('react-router-dom', () => ({ useNavigate: () => mockNavigate, useLocation: () => mockLocation }));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: mockUser }) }));
jest.mock('@/context/ProductContext', () => ({ useProduct: () => mockProduct }));
jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
jest.mock('@/context/LanguageContext', () => ({ useI18n: () => ({ locale: 'en' }) }));
jest.mock('@/context/NotificationContext', () => ({ useNotification: () => ({ addNotification: mockNotify }) }));
jest.mock('@/context/ChatHubContext', () => ({
  useChatHub: () => ({ connection: mockConnection, isConnected: true }),
}));
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
jest.mock('@/lib/realtime/productGroupSubscription', () => ({ acquireProductGroup: () => () => undefined }));
jest.mock('@/features/task-management/pages/TaskManagement', () => () => null);
jest.mock('@/components/ui/DatePicker', () => ({ DateInput: () => null }));
jest.mock('@/features/task-management', () => ({
  fetchTaskSummariesForProduct: jest.fn(),
  fetchAllSprintsForProduct: jest.fn(),
  fetchTaskSummaryPage: jest.fn(),
  formatDateSafe: () => '',
  getColumnStatusLabel: () => '',
  updateTaskSprints: jest.fn(),
  createSprint: jest.fn(),
}));

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((accept, fail) => {
    resolve = accept;
    reject = fail;
  });
  return { promise, resolve, reject };
}

const tasks = fetchTaskSummariesForProduct as jest.Mock;
const sprints = fetchAllSprintsForProduct as jest.Mock;
const pair = () => ({ tasks: deferred<object[]>(), sprints: deferred<object[]>() });
type Pair = ReturnType<typeof pair>;

async function finish(read: Pair, name: string, id: number) {
  await act(async () => {
    read.tasks.resolve([{ id, title: `${name} task`, sprintId: null, priority: 'high' }]);
    read.sprints.resolve([{ id, name: `${name} sprint`, status: 'planned' }]);
  });
}

function reads(...pairs: Pair[]) {
  for (const read of pairs) {
    tasks.mockReturnValueOnce(read.tasks.promise);
    sprints.mockReturnValueOnce(read.sprints.promise);
  }
}

beforeEach(() => {
  mockProduct.currentProductId = 1;
  mockProduct.currentAccountId = 1;
  mockProduct.currentProduct = 'Alpha';
  mockLocation.search = '';
});

it('keeps the newest sprint results when the routed Backlog receives an overlapping focus refresh', async () => {
  mockLocation.search = '?tab=sprints';
  const initial = pair(),
    refreshed = pair();
  reads(initial, refreshed);
  const columns = authFetch as jest.Mock;
  columns.mockResolvedValue({ ok: true, json: async () => [] });
  (fetchTaskSummaryPage as jest.Mock).mockResolvedValue({ items: [], totalCount: 0, totalPages: 1 });
  const commits = jest.fn();
  render(
    <React.Profiler id="routed-backlog" onRender={commits}>
      <TaskBacklogList />
    </React.Profiler>,
  );
  fireEvent(window, new Event('focus'));
  await finish(refreshed, 'Current', 9);
  await finish(initial, 'Obsolete', 8);
  expect(screen.queryByText('Obsolete sprint')).not.toBeInTheDocument();
  expect(screen.getAllByText('Current sprint').length).toBeGreaterThan(0);
  expect(sprints.mock.calls.map(([id]) => id)).toEqual([1, 1]);
  expect(columns).toHaveBeenCalledTimes(2);
  expect(sprints.mock.calls[0][1].signal.aborted).toBe(true);
  expect(columns.mock.calls[0][1].signal.aborted).toBe(true);
  expect(commits).toHaveBeenCalled();
});

it('does not re-expose protected sprints while a previously denied routed Backlog refreshes', async () => {
  mockLocation.search = '?tab=sprints';
  const initial = pair(),
    denied = pair(),
    retry = pair();
  reads(initial, denied, retry);
  const columns = authFetch as jest.Mock;
  columns.mockResolvedValueOnce({ ok: true, json: async () => [] });
  columns.mockResolvedValueOnce({ ok: false, status: 403, json: async () => ({}) });
  columns.mockResolvedValueOnce({ ok: true, json: async () => [] });
  (fetchTaskSummaryPage as jest.Mock).mockResolvedValue({ items: [], totalCount: 0, totalPages: 1 });
  render(<TaskBacklogList />);
  await finish(initial, 'Protected', 9);
  expect(screen.getAllByText('Protected sprint').length).toBeGreaterThan(0);
  fireEvent(window, new Event('focus'));
  await finish(denied, 'Protected', 9);
  expect(screen.getByText(/don't have permission/i)).toBeInTheDocument();
  fireEvent(window, new Event('focus'));
  expect(screen.queryByText('Protected sprint')).not.toBeInTheDocument();
  await finish(retry, 'Approved', 8);
  expect(screen.getAllByText('Approved sprint').length).toBeGreaterThan(0);
});
