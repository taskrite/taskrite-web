import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Clockwork from '../Clockwork';
import { authFetch } from '@/lib/api/apiClient';
import { fetchTaskForTimeEntry, fetchTimeEntries } from '../../api/clockworkApi';
let mockSearch = '';
let mockProductId = 1;
const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({
  MemoryRouter: ({ initialEntries, children }: any) => {
    mockSearch = initialEntries[0].replace(/^[^?]*/, '');
    return children;
  },
  useLocation: () => ({ pathname: '/clockwork', search: mockSearch }),
  useNavigate: () => mockNavigate,
}));
jest.mock('../../api/clockworkApi', () => ({ fetchTaskForTimeEntry: jest.fn(), fetchTimeEntries: jest.fn() }));
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn(async () => ({ ok: true, json: async () => [] })) }));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { userId: 1 } }) }));
jest.mock('@/context/ProductContext', () => ({
  useProduct: () => ({ currentProduct: 'Synthetic', currentProductId: mockProductId, currentAccountId: 1 }),
}));
jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
jest.mock('@/context/NotificationContext', () => {
  const addNotification = jest.fn();
  return { useNotification: () => ({ addNotification }) };
});
jest.mock('@/context/LanguageContext', () => {
  const t = (key: string) => key;
  return { useI18n: () => ({ t, locale: 'en' }) };
});
jest.mock('../../components/ClockworkFilters', () => ({ ClockworkFilterToolbar: () => null }));
jest.mock('../../components/CellDetailModal', () => ({ CellDetailModal: () => null }));
jest.mock('../../components/DeleteWorklogDialog', () => ({ DeleteWorklogDialog: () => null }));
jest.mock('../../components/EntryDetailModal', () => ({ EntryDetailModal: () => null }));
jest.mock('../../components/TimeEntryModal', () => ({ TimeEntryModal: () => null }));
jest.mock('../../components/MyTimeWorkspace', () => ({
  MyTimeWorkspace: ({ entries, tasks }: any) => (
    <div data-testid="rows">
      {entries.length}:{tasks.size}
    </div>
  ),
}));
jest.mock('../../components/TimesheetsWorkspace', () => ({
  TimesheetsWorkspace: ({ rows, totalHours, setSelectedCell }: any) => (
    <div data-testid="timesheets">
      <output data-testid="timesheet-total">{totalHours}</output>
      {rows.map((row: any) => (
        <button
          key={row.key}
          onClick={() => {
            const cell = row.cells.find((cell: any) => cell.entries.length) ?? row.cells[0];
            setSelectedCell({
              developer: row.developer,
              developerId: row.developerId,
              date: cell.date,
              entries: cell.entries,
            });
          }}
        >
          {row.developer}:{row.totalHours}
        </button>
      ))}
    </div>
  ),
}));
jest.mock('../../components/TeamInsightsWorkspace', () => ({
  TeamInsightsWorkspace: () => <div data-testid="team" />,
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockProductId = 1;
  (authFetch as jest.Mock).mockResolvedValue({ ok: true, json: async () => [] });
  (fetchTaskForTimeEntry as jest.Mock).mockImplementation(async id => ({ id, title: `Task ${id}` }));
});

test.each([10, 50, 100, 500])('actual page filters %i entries before enrichment', async count => {
  (fetchTimeEntries as jest.Mock).mockResolvedValue(
    Array.from({ length: count }, (_, i) => ({
      id: i + 1,
      taskId: i + 1,
      task: `Task ${i}`,
      project: 'Synthetic',
      category: i < 10 ? 'design' : 'development',
      hours: 1,
      date: '2026-10-23',
      notes: '',
      developer: 'Synthetic',
    })),
  );
  let commits = 0;
  render(
    <MemoryRouter initialEntries={['/clockwork?category=design']}>
      <React.Profiler
        id="clockwork"
        onRender={() => {
          commits++;
        }}
      >
        <Clockwork />
      </React.Profiler>
    </MemoryRouter>,
  );
  await waitFor(() => expect(screen.getByTestId('rows')).toHaveTextContent('10:10'));
  expect(fetchTaskForTimeEntry).toHaveBeenCalledTimes(10);
  console.log(
    'WAVE2A_PAGE',
    JSON.stringify({
      entries: count,
      taskDetailInvocations: 10,
      commits,
      scope: 'jsdom; mocked API and workspace presentation',
    }),
  );
});

test.each(['team', 'timesheets'])('%s tab does not enrich unused task details', async tab => {
  (fetchTimeEntries as jest.Mock).mockResolvedValue([
    {
      id: 1,
      taskId: 1,
      task: 'Task',
      project: 'Synthetic',
      category: 'design',
      hours: 1,
      date: '2026-10-23',
      notes: '',
      developer: 'Synthetic',
    },
  ]);
  render(
    <MemoryRouter initialEntries={[`/clockwork?clockworkTab=${tab}`]}>
      <Clockwork />
    </MemoryRouter>,
  );
  await waitFor(() => expect(fetchTimeEntries).toHaveBeenCalled());
  await waitFor(() => expect(screen.getByTestId(tab)).toBeInTheDocument());
  expect(fetchTaskForTimeEntry).not.toHaveBeenCalled();
});

test('timesheets use the role-aware product roster, include zero-worklog members and enrich only an opened cell', async () => {
  (authFetch as jest.Mock).mockResolvedValue({
    ok: true,
    json: async () => ({
      members: [
        { userId: 1, userName: 'CTO member', roleName: 'CTO' },
        { userId: 10, userName: 'Ada', roleName: 'Backend Developer' },
        { userId: 11, userName: 'External', roleName: 'Other' },
        { userId: 12, userName: 'Grace', roleName: 'Project Manager' },
      ],
    }),
  });
  (fetchTimeEntries as jest.Mock).mockResolvedValue(
    [10, 1, 11, 99].map((developerId, index) => ({
      id: index + 1,
      taskId: index + 1,
      task: `Task ${index}`,
      project: 'Synthetic',
      category: 'development',
      hours: 2,
      date: '2026-11-10',
      notes: '',
      developer: `Member ${developerId}`,
      developerId,
    })),
  );
  render(
    <MemoryRouter initialEntries={['/clockwork?clockworkTab=timesheets&week=2026-11-10']}>
      <Clockwork />
    </MemoryRouter>,
  );
  await screen.findByRole('button', { name: 'Ada:2' });
  expect(screen.getByRole('button', { name: 'Grace:0' })).toBeInTheDocument();
  expect(screen.queryByText(/CTO member|External|Member 99/)).toBeNull();
  expect(screen.getByTestId('timesheet-total')).toHaveTextContent('2');
  expect(authFetch).toHaveBeenCalledWith(expect.stringContaining('/api/products/1/team'));
  expect(fetchTaskForTimeEntry).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Ada:2' }));
  await waitFor(() => expect(fetchTaskForTimeEntry).toHaveBeenCalledTimes(1));
  expect(fetchTaskForTimeEntry).toHaveBeenCalledWith(1, 1);
});

test('person search can find a product member with no worklogs', async () => {
  (fetchTimeEntries as jest.Mock).mockResolvedValue([]);
  (authFetch as jest.Mock).mockResolvedValue({
    ok: true,
    json: async () => ({
      members: [
        { userId: 10, userName: 'Ada' },
        { userId: 12, userName: 'Grace' },
      ],
    }),
  });
  render(
    <MemoryRouter initialEntries={['/clockwork?clockworkTab=timesheets&q=grace']}>
      <Clockwork />
    </MemoryRouter>,
  );
  await screen.findByRole('button', { name: 'Grace:0' });
  expect(screen.queryByRole('button', { name: 'Ada:0' })).toBeNull();
});

test('a late old-product roster response cannot populate a new product timesheet', async () => {
  (fetchTimeEntries as jest.Mock).mockResolvedValue([]);
  let resolveOld!: (value: unknown) => void;
  (authFetch as jest.Mock).mockImplementation((url: string) =>
    url.includes('/products/1/team')
      ? new Promise(resolve => {
          resolveOld = resolve;
        })
      : Promise.resolve({ ok: true, json: async () => ({ members: [{ userId: 12, userName: 'Grace' }] }) }),
  );
  const tree = () => (
    <MemoryRouter initialEntries={['/clockwork?clockworkTab=timesheets']}>
      <Clockwork />
    </MemoryRouter>
  );
  const result = render(tree());
  await waitFor(() => expect(resolveOld).toBeDefined());
  mockProductId = 2;
  result.rerender(tree());
  await screen.findByRole('button', { name: 'Grace:0' });
  await act(async () => resolveOld({ ok: true, json: async () => ({ members: [{ userId: 10, userName: 'Ada' }] }) }));
  expect(screen.queryByRole('button', { name: 'Ada:0' })).toBeNull();
});
