import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import TaskManagement from '../TaskManagement';
import { authFetch } from '@/lib/api/apiClient';
let mockLocale = 'en';
const mockNotice = jest.fn(),
  mockRefetch = jest.fn(),
  mockQuery = { invalidateQueries: jest.fn(), setQueryData: jest.fn() };
const mockColumns = [
  { id: 1, columnName: 'todo', columnLabel: 'Todo', columnOrder: 1, status: 'todo' },
  { id: 2, columnName: 'done', columnLabel: 'Done', columnOrder: 2, status: 'done' },
];
const mockTasks = [
  {
    id: 1,
    productId: 10,
    title: 'Original',
    description: '',
    priority: 'medium',
    assignee: '',
    productColumnId: 1,
    status: 'todo',
    dueDate: '',
    createdAt: '',
    tags: '',
    comments: [],
    attachments: [],
    sprintId: 1,
    sprintIds: [1],
    sprintRevision: 0,
    revision: '0x0000000000000001',
  },
];
const mockSprints = [{ id: 1, productId: 10, name: 'Active', status: 'active' }];
jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
jest.mock('@/context/LanguageContext', () => ({ useI18n: () => ({ locale: mockLocale, t: (key: string) => key }) }));
jest.mock('@/context/ProductContext', () => ({
  useProduct: () => ({ currentProduct: 'Workspace', currentProductId: 10, currentAccountId: 1 }),
}));
jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ user: { userId: 1, username: 'tester', name: 'Tester' } }),
}));
jest.mock('@/context/NotificationContext', () => ({ useNotification: () => ({ addNotification: mockNotice }) }));
jest.mock('@/context/ChatHubContext', () => ({ useChatHub: () => ({ connection: null, isConnected: false }) }));
jest.mock('@/context/AppDialogContext', () => ({ useAppDialog: () => ({ confirm: async () => true }) }));
jest.mock('react-router-dom', () => ({
  useNavigate: () => jest.fn(),
  useLocation: () => ({ search: '', pathname: '/crm/task-management' }),
}));
jest.mock('@tanstack/react-query', () => ({
  ...jest.requireActual('@tanstack/react-query'),
  useQueryClient: () => mockQuery,
}));
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
jest.mock('@/features/task-management', () => ({
  ...jest.requireActual('@/features/task-management'),
  useCurrentSprintTasksQuery: () => ({ data: mockTasks, isLoading: false, error: null, refetch: mockRefetch }),
  useProductSprintsQuery: () => ({ data: mockSprints, refetch: jest.fn() }),
  useTaskAssigneesQuery: () => ({ data: { users: [] } }),
  useProductGitLabConfigsQuery: () => ({ data: [] }),
}));
jest.mock('../../hooks/useProductColumns', () => ({
  useProductColumns: () => ({
    columns: mockColumns,
    setColumns: jest.fn(),
    columnLoadState: 'ready',
    retryColumns: jest.fn(),
  }),
}));
jest.mock('../../hooks/useTaskRealtimeSync', () => ({ useTaskRealtimeSync: () => {} }));
jest.mock('../../hooks/useTaskDetailPanels', () => ({
  useTaskDetailPanels: () => ({
    subtasks: [],
    loadingSubtasks: false,
    setSubtasks: jest.fn(),
    fetchSubTasks: jest.fn(),
    cdnFiles: [],
    loadingCdnFiles: false,
    setCdnFiles: jest.fn(),
    fetchCdnFiles: jest.fn(),
    taskHistory: [],
    loadingTaskHistory: false,
    setTaskHistory: jest.fn(),
    fetchTaskHistory: jest.fn(),
    taskCommits: [],
    loadingTaskCommits: false,
    setTaskCommits: jest.fn(),
    fetchTaskCommits: jest.fn(),
  }),
}));
jest.mock('../../hooks/useTaskCreateIntent', () => ({ useTaskCreateIntent: () => {} }));
jest.mock('@/features/billing/hooks/useBillingOverview', () => ({
  useBillingOverview: () => ({ overview: null, isLoading: false }),
  findBillingFeature: () => null,
}));
jest.mock('../../components/board/TaskBoardWorkspace', () => ({
  __esModule: true,
  default: (p: any) => (
    <div data-testid="board">
      <input
        aria-label="Shared search"
        value={p.filter.search}
        onChange={e => p.setFilter({ ...p.filter, search: e.target.value })}
      />
      <button onClick={() => p.handleOpenModal()}>Create</button>
      <button onClick={() => p.handleOpenModal(mockTasks[0])}>Edit</button>
      <button onClick={() => p.setPendingTaskDelete({ id: 1, title: 'Original' })}>Delete</button>
      <button onMouseDown={e => p.handleMouseDown(e, mockTasks[0])}>Drag</button>
      <button onClick={() => p.handleDropTask(2)}>Drop</button>
      <output data-testid="column">{p.filteredTasks[0]?.productColumnId}</output>
    </div>
  ),
}));
jest.mock('../../components/TaskManagementOverlays', () => ({
  __esModule: true,
  default: (p: any) => (
    <>
      {p.showModal && (
        <div role="dialog">
          <input
            aria-label="Draft"
            value={p.formData.title ?? ''}
            onChange={e => p.setFormData({ ...p.formData, title: e.target.value, productColumnId: 1 })}
          />
          <button onClick={p.handleSaveTask}>Save</button>
          <output>{p.quickCreateErrors?.title}</output>
        </div>
      )}
      {p.pendingTaskDelete && <button onClick={() => p.handleDeleteTask(1)}>Confirm delete</button>}
    </>
  ),
}));
beforeEach(() => {
  mockLocale = 'en';
  mockNotice.mockClear();
  mockRefetch.mockReset().mockResolvedValue({ data: mockTasks });
  (authFetch as jest.Mock).mockImplementation(async (_url: string, opts?: RequestInit) =>
    opts?.method
      ? new Response(JSON.stringify({ message: 'SQL secret' }), {
          status: 403,
          headers: { 'content-type': 'application/json' },
        })
      : new Response(JSON.stringify(/\/api\/tasks\/1$/.test(_url) ? mockTasks[0] : []), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
  );
});
test.each(['en', 'tr'])(
  'real page keeps failed update draft and shows localized permission error (%s)',
  async locale => {
    mockLocale = locale;
    render(<TaskManagement />);
    fireEvent.click(await screen.findByText('Edit'));
    fireEvent.change(await screen.findByLabelText('Draft'), { target: { value: 'Unsaved draft' } });
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() =>
      expect(mockNotice).toHaveBeenCalledWith(
        expect.stringContaining(locale === 'tr' ? 'yetkiniz bulunmuyor' : "don't have permission"),
        'error',
      ),
    );
    expect(screen.getByLabelText('Draft')).toHaveValue('Unsaved draft');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(mockNotice.mock.calls.some(c => c[1] === 'success')).toBe(false);
    expect(JSON.stringify(mockNotice.mock.calls)).not.toContain('SQL secret');
  },
);
test('failed create preserves form', async () => {
  render(<TaskManagement />);
  fireEvent.click(await screen.findByText('Create'));
  fireEvent.change(await screen.findByLabelText('Draft'), { target: { value: 'Create draft' } });
  fireEvent.click(screen.getByText('Save'));
  await waitFor(() => expect(mockNotice).toHaveBeenCalledWith(expect.stringContaining('create tasks'), 'error'));
  expect(screen.getByLabelText('Draft')).toHaveValue('Create draft');
});
const deleteRequests = () => (authFetch as jest.Mock).mock.calls.filter(([, opts]) => opts?.method === 'DELETE');
const undoCallback = () => {
  const call = mockNotice.mock.calls.find(c => c[0] === 'common.taskDeleted');
  expect(call?.slice(1, 5)).toEqual(['success', 5000, undefined, 'taskManagement.undoDelete']);
  return call![5] as () => void;
};
describe('delete with undo window', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());
  test('hides the task at once; Undo restores it and no request is ever sent', async () => {
    render(<TaskManagement />);
    fireEvent.click(await screen.findByText('Delete'));
    fireEvent.click(screen.getByText('Confirm delete'));
    expect(screen.getByTestId('column')).toHaveTextContent('');
    act(() => undoCallback()());
    expect(screen.getByTestId('column')).toHaveTextContent('1');
    act(() => {
      jest.advanceTimersByTime(10000);
    });
    expect(deleteRequests()).toHaveLength(0);
  });
  test('sends the request after the window; a failed delete puts the task back with an error', async () => {
    render(<TaskManagement />);
    fireEvent.click(await screen.findByText('Delete'));
    fireEvent.click(screen.getByText('Confirm delete'));
    expect(deleteRequests()).toHaveLength(0);
    act(() => {
      jest.advanceTimersByTime(5000);
    });
    expect(deleteRequests()).toHaveLength(1);
    await waitFor(() => expect(mockNotice).toHaveBeenCalledWith(expect.stringContaining('delete this task'), 'error'));
    expect(screen.getByTestId('column')).toHaveTextContent('1');
  });
  test('unmounting sends a pending delete instead of dropping it', async () => {
    const view = render(<TaskManagement />);
    fireEvent.click(await screen.findByText('Delete'));
    fireEvent.click(screen.getByText('Confirm delete'));
    view.unmount();
    expect(deleteRequests()).toHaveLength(1);
  });
});
test('rejected optimistic column move rolls back and never reports success', async () => {
  render(<TaskManagement />);
  await screen.findByText('Drag');
  fireEvent.mouseDown(screen.getByText('Drag'), { clientX: 0, clientY: 0 });
  fireEvent.mouseMove(screen.getByTestId('board'), { clientX: 40, clientY: 40 });
  fireEvent.click(screen.getByText('Drop'));
  await waitFor(() =>
    expect(mockNotice).toHaveBeenCalledWith(expect.stringContaining("don't have permission"), 'error'),
  );
  expect(screen.getByTestId('column')).toHaveTextContent('1');
  expect(mockNotice.mock.calls.some(c => c[1] === 'success')).toBe(false);
});
test('revision conflict preserves the edited form and shows conflict rather than a generic failure', async () => {
  const base = (authFetch as jest.Mock).getMockImplementation()!;
  (authFetch as jest.Mock).mockImplementation((url: string, opts?: RequestInit) =>
    opts?.method === 'PUT'
      ? Promise.resolve(
          new Response(JSON.stringify({ code: 'task_revision_conflict', message: 'SQL secret' }), {
            status: 409,
            headers: { 'content-type': 'application/json' },
          }),
        )
      : base(url, opts),
  );
  render(<TaskManagement />);
  fireEvent.click(await screen.findByText('Edit'));
  fireEvent.change(await screen.findByLabelText('Draft'), { target: { value: 'Conflicting draft' } });
  fireEvent.click(screen.getByText('Save'));
  await waitFor(() => expect(mockNotice).toHaveBeenCalledWith(expect.stringContaining('task changed'), 'error'));
  expect(screen.getByLabelText('Draft')).toHaveValue('Conflicting draft');
  expect(mockNotice.mock.calls.some(c => c[1] === 'success')).toBe(false);
});
test('Board and List share a single toolbar instance and retain its filter across repeated view switches', async () => {
  render(<TaskManagement />);
  const search = await screen.findByRole('textbox', { name: 'Shared search' });
  fireEvent.change(search, { target: { value: 'Original' } });
  for (let turn = 0; turn < 2; turn++) {
    fireEvent.click(screen.getByRole('button', { name: /^List$/ }));
    expect(screen.getAllByRole('textbox', { name: 'Shared search' })).toHaveLength(1);
    expect(screen.getByRole('table')).toHaveTextContent('Original');
    expect(screen.getByRole('textbox', { name: 'Shared search' })).toBe(search);
    fireEvent.click(screen.getByRole('button', { name: /^Board$/ }));
    expect(screen.getAllByRole('textbox', { name: 'Shared search' })).toHaveLength(1);
    expect(search).toHaveValue('Original');
  }
});

test('workspace toolbar preserves native button focus, filter actions, and render/request shape', async () => {
  const userEvent: typeof import('@testing-library/user-event').default =
    jest.requireActual('@testing-library/user-event').default;
  const { createHash }: typeof import('crypto') = jest.requireActual('crypto');
  let commits = 0;
  const { container } = render(
    <React.Profiler
      id="TaskManagement"
      onRender={() => {
        commits++;
      }}
    >
      <TaskManagement />
    </React.Profiler>,
  );
  const search = await screen.findByRole('textbox', { name: 'Shared search' });
  const board = screen.getByRole('button', { name: 'Board' });
  const list = screen.getByRole('button', { name: 'List' });
  const header = container.querySelector('header.enterprise-page-header')!;
  const tabs = header.nextElementSibling!;
  expect(tabs).toContainElement(board);
  expect(Array.from(board.parentElement!.querySelectorAll('button')).map(button => button.textContent)).toEqual([
    'Board',
    'List',
    'Deadline timeline',
  ]);
  expect(board).toHaveAttribute('aria-pressed', 'true');
  const totalNodes = (node: Node): number =>
    1 + Array.from(node.childNodes).reduce((sum, child) => sum + totalNodes(child), 0);
  const snapshots: Array<{ hash: string; nodes: number }> = [];
  const recordDom = () =>
    snapshots.push({
      hash: createHash('sha256')
        .update(header.outerHTML + tabs.outerHTML)
        .digest('hex'),
      nodes: totalNodes(header) + totalNodes(tabs),
    });
  const requestTrace = () =>
    jest.mocked(authFetch).mock.calls.map(([url, options]) => {
      const { pathname, search } = new URL(url.toString());
      return { pathname, search, method: options?.method ?? 'GET' };
    });
  recordDom();
  const initialRequests = requestTrace();
  const initialRefetches = mockRefetch.mock.calls.length;
  const beforeInteractions = commits;

  list.focus();
  userEvent.keyboard('{Enter}');
  expect(list).toHaveFocus();
  expect(list).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('table')).toHaveTextContent('Original');
  recordDom();
  board.focus();
  userEvent.keyboard('{Enter}');
  expect(board).toHaveFocus();
  expect(board).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('textbox', { name: 'Shared search' })).toBe(search);
  recordDom();

  fireEvent.change(search, { target: { value: 'No matching task' } });
  fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
  expect(screen.getByRole('button', { name: 'Export' })).toBeDisabled();
  recordDom();
  fireEvent.change(search, { target: { value: '' } });
  expect(screen.getByRole('button', { name: 'Export' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
  recordDom();
  const finalRequests = requestTrace();
  expect(finalRequests).toEqual(initialRequests);
  expect(mockRefetch).toHaveBeenCalledTimes(initialRefetches);
  console.info(
    'B1_TOOLBAR_FIXTURE',
    JSON.stringify({
      snapshots,
      commits: commits - beforeInteractions,
      requests: finalRequests,
      refetches: initialRefetches,
    }),
  );
});

test('characterizes view switching and the revision read before an optimistic drop', async () => {
  const fetch = jest.mocked(authFetch);
  const defaultFetch = (authFetch as jest.Mock).getMockImplementation()!;
  let completeRead!: () => void;
  let completeMove!: () => void;
  let start = performance.now();
  const measures: Record<string, number> = {};
  const stamp = (name: string) => {
    measures[name] = performance.now() - start;
  };
  const reply = (body: unknown) =>
    new Response(JSON.stringify(body), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  fetch.mockImplementation((url, options) => {
    const path = new URL(url.toString()).pathname;
    if (path === '/api/tasks/1') {
      stamp('revision-request');
      return new Promise(resolve => {
        completeRead = () => {
          stamp('revision-response');
          resolve(reply(mockTasks[0]));
        };
      });
    }
    if (path === '/api/tasks/1/column') {
      stamp('move-request');
      return new Promise(resolve => {
        completeMove = () => {
          const revision = '0x0000000000000002';
          stamp('move-response');
          resolve(reply({ revision, task: { ...mockTasks[0], productColumnId: 2, revision } }));
        };
      });
    }
    return defaultFetch(url, options);
  });

  let commits = 0;
  render(
    <React.Profiler
      id="board"
      onRender={() => {
        commits++;
      }}
    >
      <TaskManagement />
    </React.Profiler>,
  );
  await screen.findByRole('button', { name: 'Drag' });
  const readsBeforeViews = fetch.mock.calls.length;
  const commitsBeforeViews = commits;
  start = performance.now();
  fireEvent.click(screen.getByRole('button', { name: 'List' }));
  expect(screen.getByRole('button', { name: 'List' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('table')).toHaveTextContent('Original');
  stamp('list-dom');
  fireEvent.click(screen.getByRole('button', { name: 'Deadline timeline' }));
  expect(screen.getByRole('button', { name: 'Deadline timeline' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByText('No tasks have a due date.')).toBeVisible();
  stamp('timeline-dom');
  fireEvent.click(screen.getByRole('button', { name: 'Board' }));
  expect(screen.getByTestId('column')).toHaveTextContent('1');
  stamp('board-dom');
  expect(fetch).toHaveBeenCalledTimes(readsBeforeViews);
  const viewCommits = commits - commitsBeforeViews;
  const commitsBeforeMove = commits;

  fireEvent.mouseDown(screen.getByText('Drag'), { clientX: 0, clientY: 0 });
  fireEvent.mouseMove(screen.getByTestId('board'), { clientX: 40, clientY: 40 });
  start = performance.now();
  fireEvent.click(screen.getByText('Drop'));
  await waitFor(() => expect(completeRead).toBeDefined());
  expect(screen.getByTestId('column')).toHaveTextContent('1');
  await act(async () => completeRead());
  expect(screen.getByTestId('column')).toHaveTextContent('2');
  stamp('optimistic-dom');
  expect(completeMove).toBeDefined();
  await act(async () => completeMove());
  expect(screen.getByTestId('column')).toHaveTextContent('2');
  stamp('canonical-dom');
  const requests = fetch.mock.calls.slice(readsBeforeViews).map(([url, options]) => ({
    path: new URL(url.toString()).pathname,
    method: options?.method ?? 'GET',
  }));
  expect(requests).toEqual([
    { path: '/api/tasks/1', method: 'GET' },
    { path: '/api/tasks/1/column', method: 'PUT' },
  ]);
  console.info(
    'P3_BOARD_TRACE',
    JSON.stringify({ measures, viewCommits, moveCommits: commits - commitsBeforeMove, requests }),
  );
});
