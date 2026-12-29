import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import DashboardV2 from '../DashboardPage';
jest.mock(
  '@/features/onboarding/components/FirstWorkGuide',
  () => () =>
    globalThis.localStorage.getItem('taskrite.onboarding.0.42') === 'open' ? <div>Getting started together</div> : null,
);
import {
  fetchCurrentDashboardContext,
  fetchDashboardDataByProduct,
  saveDashboardWidgetPreferences,
} from '@/features/dashboard';
import { resetSessionScope } from '@/lib/auth/sessionScope';

jest.mock('react-router-dom', () => ({
  useLocation: () => ({ pathname: '/crm/dashboard', search: '' }),
  useNavigate: () => jest.fn(),
}));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: null }) }));
let mockProduct = { currentProductId: 42, currentAccountId: 1, validationRevision: 0, currentProduct: 'Synthetic A' };
let mockHub: any = { connection: null, isConnected: false };
const mockMount = jest.fn();
jest.mock('@/context/ProductContext', () => ({ useProduct: () => mockProduct }));
let mockExperience = {
  authorizationStatus: 'authorized',
  isRestrictedSupportUser: false,
  productRoleName: 'Software Developer',
};
jest.mock('@/context/WorkspaceExperienceContext', () => ({ useWorkspaceExperience: () => mockExperience }));
let mockLocale = 'en';
jest.mock('@/context/LanguageContext', () => ({
  useI18n: () => ({ locale: mockLocale, t: jest.requireActual('@/i18n').getT(mockLocale) }),
}));
jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
jest.mock('@/context/ChatHubContext', () => ({ useChatHub: () => mockHub }));
jest.mock('@/lib/api/apiClient', () => ({ authFetch: async () => ({ ok: false }) }));
jest.mock('@/features/dashboard', () => ({
  ...jest.requireActual('@/features/dashboard'),
  fetchCurrentDashboardContext: jest.fn(),
  fetchDashboardDataByProduct: jest.fn(),
  saveDashboardWidgetPreferences: jest.fn(),
  invalidateDashboardDataCache: jest.fn(),
}));
jest.mock('../../components/DepartmentDashboard', () => ({
  DepartmentDashboardV2: (props: any) => {
    jest.requireActual('react').useEffect(() => {
      mockMount();
    }, []);
    return (
      <div>
        {props.departmentSelector}
        {props.bodyStatus ?? (
          <>
            {props.onboarding}
            <input aria-label="Unsaved form" defaultValue="" />
            <output data-testid="allowed">{JSON.stringify(props.accessibleWidgetKeys)}</output>
            <output data-testid="data">{JSON.stringify(props.dashboardData)}</output>
            {props.headerInfo}
            <output data-testid="draft">{JSON.stringify(props.preferences)}</output>
            <output data-testid="editing">{String(props.editing)}</output>
            <output data-testid="quick-actions">
              {JSON.stringify([props.taskCreateHref, props.ticketCreateHref, props.canOpenCalendar, props.productName])}
            </output>
            <output data-testid="status">{props.saveStatus}</output>
            <output data-testid="row-height">{props.rowHeight}</output>
            <output data-testid="default-mode">{String(props.contentDefaultLayout)}</output>
            <button onClick={props.onCustomize}>Customize</button>
            <button
              onClick={() => props.onPreferencesChange(props.preferences.map((item: any) => ({ ...item, h: 4 })))}
            >
              Change size
            </button>
            <button onClick={props.onResetLayout}>Restore</button>
            <button onClick={props.onFitLayout}>Fit</button>
            <button onClick={() => props.onProfileApply('management')}>Management profile</button>
            <button onClick={props.onCancelEdit}>Cancel</button>
            <button onClick={props.onRefresh}>Refresh</button>
            <button onClick={props.onSaveLayout}>Save</button>
          </>
        )}
      </div>
    );
  },
}));

beforeEach(() => {
  mockLocale = 'en';
  mockExperience = {
    authorizationStatus: 'authorized',
    isRestrictedSupportUser: false,
    productRoleName: 'Software Developer',
  };
  jest.clearAllMocks();
  localStorage.clear();
  mockProduct = { currentProductId: 42, currentAccountId: 1, validationRevision: 0, currentProduct: 'Synthetic A' };
  mockHub = { connection: null, isConnected: false };
  (fetchCurrentDashboardContext as jest.Mock).mockResolvedValue({
    activeDepartment: { id: 1, name: 'IT', code: 'IT' },
    permissions: [],
    eligibleWidgets: [{ key: 'quick-actions' }],
    layout: { version: 5, widgets: [{ key: 'quick-actions', visible: true, x: 6, y: 2, w: 6, h: 2 }] },
  });
  (fetchDashboardDataByProduct as jest.Mock).mockResolvedValue({});
});
const savedWidget = () =>
  JSON.parse(screen.getByTestId('draft').textContent!).find((item: any) => item.widgetKey === 'quick-actions');
async function start() {
  render(<DashboardV2 />);
  await screen.findByText('Customize');
  fireEvent.click(screen.getByText('Customize'));
}

test('characterizes first Dashboard content with either parallel response held back', async () => {
  const contextFetch = fetchCurrentDashboardContext as jest.Mock;
  const statsFetch = fetchDashboardDataByProduct as jest.Mock;
  const context = {
    activeDepartment: { id: 1, name: 'IT', code: 'IT' },
    permissions: [],
    eligibleWidgets: [{ key: 'quick-actions' }],
    layout: { version: 5, widgets: [] },
  };
  const samples = [];
  for (const delayed of ['context', 'stats', 'context', 'stats', 'context'] as const) {
    const start = performance.now();
    const requestTimes: number[] = [];
    const completionTimes: number[] = [];
    let completeContext!: () => void;
    let completeStats!: () => void;
    let commits = 0;
    contextFetch.mockImplementationOnce(
      () =>
        new Promise(resolve => {
          requestTimes.push(performance.now() - start);
          completeContext = () => {
            completionTimes.push(performance.now() - start);
            resolve(context);
          };
        }),
    );
    statsFetch.mockImplementationOnce(
      () =>
        new Promise(resolve => {
          requestTimes.push(performance.now() - start);
          completeStats = () => {
            completionTimes.push(performance.now() - start);
            resolve({ totalTasks: 17 });
          };
        }),
    );
    const view = render(
      <React.Profiler
        id="dashboard"
        onRender={() => {
          commits++;
        }}
      >
        <DashboardV2 />
      </React.Profiler>,
    );
    expect(requestTimes).toHaveLength(2);
    const loadingObservedMs = performance.now() - start;
    expect(screen.queryByTestId('data')).not.toBeInTheDocument();
    await act(async () => {
      if (delayed === 'context') completeStats();
      else completeContext();
    });
    expect(screen.queryByTestId('data')).not.toBeInTheDocument();
    await act(async () => {
      if (delayed === 'context') completeContext();
      else completeStats();
    });
    expect(screen.getByTestId('data')).toHaveTextContent('"totalTasks":17');
    samples.push({
      delayed,
      requests: requestTimes.length,
      requestTimes,
      completionTimes,
      loadingObservedMs,
      usableDomMs: performance.now() - start,
      commits,
      nodes: view.container.querySelectorAll('*').length,
    });
    view.unmount();
  }
  expect(mockMount).toHaveBeenCalledTimes(5);
  console.info('P2_DASHBOARD_TRACE', JSON.stringify(samples));
});
test('scopes quick-create intents and task product labels to the active product', async () => {
  const { rerender } = render(<DashboardV2 />);
  await screen.findByText('Customize');
  expect(screen.getByTestId('quick-actions')).toHaveTextContent(
    '["/crm/task-management?newTask=1&createProductId=42","/crm/support-tickets?newTicket=1&createProductId=42",true,"Synthetic A"]',
  );
  mockExperience = { authorizationStatus: 'authorized', isRestrictedSupportUser: true, productRoleName: 'Other' };
  mockProduct = { currentProductId: 78, currentAccountId: 1, validationRevision: 0, currentProduct: 'Synthetic B' };
  rerender(<DashboardV2 />);
  await screen.findByText('Customize');
  expect(screen.getByTestId('quick-actions')).toHaveTextContent(
    '[null,"/crm/support-tickets?newTicket=1&createProductId=78",false,"Synthetic B"]',
  );
  mockExperience = { ...mockExperience, authorizationStatus: 'unauthorized' };
  rerender(<DashboardV2 />);
  expect(screen.getByTestId('quick-actions')).toHaveTextContent('[null,null,false,"Synthetic B"]');
});
test('language changes retain an unsaved customization draft without fetching again', async () => {
  const { rerender } = render(<DashboardV2 />);
  await screen.findByText('Customize');
  fireEvent.click(screen.getByText('Customize'));
  fireEvent.click(screen.getByText('Change size'));
  const before = screen.getByTestId('draft').textContent;
  mockLocale = 'tr';
  rerender(<DashboardV2 />);
  expect(screen.getByTestId('editing')).toHaveTextContent('true');
  expect(screen.getByTestId('draft').textContent).toBe(before);
  expect(fetchCurrentDashboardContext).toHaveBeenCalledTimes(1);
  expect(fetchDashboardDataByProduct).toHaveBeenCalledTimes(1);
});
test('inherited zero-version layout retains geometry; fit/profile are explicit draft changes and cancel restores', async () => {
  (fetchCurrentDashboardContext as jest.Mock).mockResolvedValue({
    activeDepartment: { id: 1, name: 'Other', code: 'OTHER' },
    permissions: [],
    eligibleWidgets: [{ key: 'quick-actions' }],
    layout: {
      version: 0,
      isInherited: true,
      rowHeight: 64,
      widgets: [{ key: 'quick-actions', visible: true, x: 3, y: 13, w: 6, h: 4 }],
    },
  });
  render(<DashboardV2 />);
  await screen.findByText('Customize');
  expect(screen.getByTestId('default-mode')).toHaveTextContent('false');
  const original = screen.getByTestId('draft').textContent;
  fireEvent.click(screen.getByText('Customize'));
  expect(screen.getByTestId('draft').textContent).toBe(original);
  fireEvent.click(screen.getByText('Fit'));
  expect(screen.getByTestId('row-height')).toHaveTextContent('48');
  fireEvent.click(screen.getByText('Management profile'));
  expect(saveDashboardWidgetPreferences).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Cancel'));
  expect(screen.getByTestId('draft').textContent).toBe(original);
  expect(screen.getByTestId('row-height')).toHaveTextContent('64');
});
test('initial loading is announced and does not display zero metrics before the response', async () => {
  let finish!: (data: unknown) => void;
  (fetchDashboardDataByProduct as jest.Mock).mockImplementationOnce(
    () =>
      new Promise(resolve => {
        finish = resolve;
      }),
  );
  render(<DashboardV2 />);
  const loading = screen.getByRole('status');
  expect(loading).toBeInTheDocument();
  expect(screen.queryByText('Customize')).not.toBeInTheDocument();
  finish({});
  await screen.findByText('Customize');
  expect(loading).not.toBeInTheDocument();
});
test('refresh preserves the unsaved draft and Cancel restores persisted dimensions', async () => {
  await start();
  fireEvent.click(screen.getByText('Change size'));
  expect(screen.getByTestId('draft')).toHaveTextContent('"h":4');
  fireEvent.click(screen.getByText('Refresh'));
  await waitFor(() => expect(fetchDashboardDataByProduct).toHaveBeenCalledTimes(2));
  expect(screen.getByTestId('draft')).toHaveTextContent('"h":4');
  fireEvent.click(screen.getByText('Cancel'));
  expect(screen.getByTestId('draft')).toHaveTextContent('"h":2');
  expect(screen.getByTestId('editing')).toHaveTextContent('false');
});
test('Restore changes only the draft until Save', async () => {
  await start();
  fireEvent.click(screen.getByText('Restore'));
  expect(saveDashboardWidgetPreferences).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Cancel'));
  expect(screen.getByTestId('draft')).toHaveTextContent('"x":6');
});
test('failed saves keep the draft and edit mode', async () => {
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});
  (saveDashboardWidgetPreferences as jest.Mock).mockRejectedValue(new Error('Denied'));
  await start();
  fireEvent.click(screen.getByText('Change size'));
  fireEvent.click(screen.getByText('Save'));
  await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('error'));
  expect(screen.getByTestId('draft')).toHaveTextContent('"h":4');
  expect(screen.getByTestId('editing')).toHaveTextContent('true');
  log.mockRestore();
});

test('successful saves adopt the server layout and leave edit mode', async () => {
  (saveDashboardWidgetPreferences as jest.Mock).mockResolvedValue({
    preferences: [{ widgetKey: 'quick-actions', isVisible: true, position: 1, x: 0, y: 2, w: 6, h: 3 }],
    version: 6,
  });
  await start();
  fireEvent.click(screen.getByText('Change size'));
  fireEvent.click(screen.getByText('Save'));
  await waitFor(() => expect(screen.getByTestId('editing')).toHaveTextContent('false'));
  expect(screen.getByTestId('draft')).toHaveTextContent('"h":3');
  expect(saveDashboardWidgetPreferences).toHaveBeenCalledWith(42, 'IT', expect.any(Array), 5, null, 64);
});

test('a forbidden refresh removes previously visible data', async () => {
  await start();
  (fetchCurrentDashboardContext as jest.Mock).mockRejectedValue(Object.assign(new Error('Forbidden'), { status: 403 }));
  fireEvent.click(screen.getByText('Refresh'));
  await screen.findByText("You don't have permission to view reports.");
  expect(screen.queryByText('Customize')).not.toBeInTheDocument();
});

const confirmedDashboardContext = {
  authorizationConfirmed: true,
  activeDepartment: { id: 1, name: 'IT', code: 'IT' },
  departments: [
    { id: 1, name: 'IT', code: 'IT' },
    { id: 2, name: 'Finance', code: 'FINANCE' },
  ],
  permissions: [],
  eligibleWidgets: [{ key: 'quick-actions' }],
  layout: { version: 5, widgets: [{ key: 'quick-actions', visible: true, x: 6, y: 2, w: 6, h: 2 }] },
};

test('verified context exposes functional filters before metrics and keeps the same focused filter', async () => {
  let finish!: (data: unknown) => void;
  const reads = fetchDashboardDataByProduct as jest.Mock;
  (fetchCurrentDashboardContext as jest.Mock).mockResolvedValue(confirmedDashboardContext);
  reads.mockImplementationOnce(
    () =>
      new Promise(resolve => {
        finish = resolve;
      }),
  );
  const commits = jest.fn();
  const start = performance.now();
  const view = render(
    <React.Profiler id="partial-dashboard" onRender={commits}>
      <DashboardV2 />
    </React.Profiler>,
  );
  const filter = await screen.findByLabelText('Dashboard department');
  const firstUsableMs = performance.now() - start;
  const partialNodes = view.container.querySelectorAll('*').length;
  filter.focus();
  expect(screen.queryByTestId('data')).not.toBeInTheDocument();
  expect(screen.queryByText('Customize')).not.toBeInTheDocument();
  await act(async () => {
    finish({ totalTasks: 17 });
  });
  expect(screen.getByTestId('data')).toHaveTextContent('"totalTasks":17');
  expect(screen.getByLabelText('Dashboard department')).toBe(filter);
  expect(filter).toHaveFocus();
  expect(fetchCurrentDashboardContext).toHaveBeenCalledTimes(1);
  expect(reads).toHaveBeenCalledTimes(1);
  console.info(
    'Q2_DASHBOARD_TRACE',
    JSON.stringify({
      firstUsableMs,
      statsUsableMs: performance.now() - start,
      partialNodes,
      finalNodes: view.container.querySelectorAll('*').length,
      commits: commits.mock.calls.length,
      requests: 2,
    }),
  );
});

test('stats 503 retains verified context and retries stats once without reloading context', async () => {
  (fetchCurrentDashboardContext as jest.Mock).mockResolvedValue(confirmedDashboardContext);
  const reads = fetchDashboardDataByProduct as jest.Mock;
  reads.mockRejectedValueOnce(Object.assign(new Error('Service error'), { status: 503 }));
  let finish!: (data: unknown) => void;
  reads.mockImplementationOnce(
    () =>
      new Promise(resolve => {
        finish = resolve;
      }),
  );
  render(<DashboardV2 />);
  await screen.findByText(/temporarily unavailable/i);
  expect(screen.getByLabelText('Dashboard department')).toBeInTheDocument();
  expect(screen.queryByTestId('data')).not.toBeInTheDocument();
  const retry = screen.getByRole('button', { name: /retry/i });
  fireEvent.click(retry);
  fireEvent.click(retry);
  expect(reads).toHaveBeenCalledTimes(2);
  expect(fetchCurrentDashboardContext).toHaveBeenCalledTimes(1);
  await act(async () => {
    finish({ marker: 'recovered' });
  });
  expect(screen.getByTestId('data')).toHaveTextContent('recovered');
});

test('early stats are never exposed after context denial and stats denial fences a late context', async () => {
  let rejectContext!: (error: Error) => void;
  const context = fetchCurrentDashboardContext as jest.Mock;
  const stats = fetchDashboardDataByProduct as jest.Mock;
  context.mockImplementationOnce(
    () =>
      new Promise((_, reject) => {
        rejectContext = reject;
      }),
  );
  stats.mockResolvedValueOnce({ marker: 'hidden KPI' });
  const view = render(<DashboardV2 />);
  expect(screen.queryByTestId('data')).not.toBeInTheDocument();
  await act(async () => {
    rejectContext(Object.assign(new Error('Forbidden'), { status: 403 }));
  });
  expect(screen.queryByText('hidden KPI')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Dashboard department')).not.toBeInTheDocument();

  let finishContext!: (data: unknown) => void;
  context.mockImplementationOnce(
    () =>
      new Promise(resolve => {
        finishContext = resolve;
      }),
  );
  stats.mockRejectedValueOnce(Object.assign(new Error('Forbidden'), { status: 403 }));
  mockProduct = { ...mockProduct, currentProductId: 99 };
  view.rerender(<DashboardV2 />);
  await screen.findByText(/don't have permission/i);
  await act(async () => {
    finishContext(confirmedDashboardContext);
  });
  expect(screen.queryByLabelText('Dashboard department')).not.toBeInTheDocument();
});

test('a late partial context from a reset session cannot open filters or display stale KPI', async () => {
  let finishOld!: (data: unknown) => void;
  (fetchCurrentDashboardContext as jest.Mock).mockImplementationOnce(
    () =>
      new Promise(resolve => {
        finishOld = resolve;
      }),
  );
  (fetchDashboardDataByProduct as jest.Mock)
    .mockResolvedValueOnce({ marker: 'old session' })
    .mockResolvedValueOnce({ marker: 'new session' });
  render(<DashboardV2 />);
  await act(async () => {
    resetSessionScope();
  });
  await waitFor(() => expect(screen.getByTestId('data')).toHaveTextContent('new session'));
  await act(async () => {
    finishOld(confirmedDashboardContext);
  });
  expect(screen.queryByText('old session')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Dashboard department')).not.toBeInTheDocument();
});

test('transient stats failure and retry preserve an active layout draft', async () => {
  const context = fetchCurrentDashboardContext as jest.Mock;
  const stats = fetchDashboardDataByProduct as jest.Mock;
  context.mockResolvedValue(confirmedDashboardContext);
  await start();
  fireEvent.click(screen.getByText('Change size'));
  stats.mockRejectedValueOnce(Object.assign(new Error('Service error'), { status: 503 }));
  fireEvent.click(screen.getByText('Refresh'));
  await screen.findByText(/temporarily unavailable/i);
  fireEvent.click(screen.getByRole('button', { name: /retry/i }));
  await waitFor(() => expect(screen.getByTestId('editing')).toHaveTextContent('true'));
  expect(screen.getByTestId('draft')).toHaveTextContent('"h":4');
  expect(context).toHaveBeenCalledTimes(2);
  expect(stats).toHaveBeenCalledTimes(3);
});

test('does not show onboarding to existing users without an explicit product creation handoff', async () => {
  render(<DashboardV2 />);
  await screen.findByText('Customize');
  expect(screen.queryByText('Getting started together')).not.toBeInTheDocument();
  expect(screen.queryByText(/Layout:|Received at|Metric scopes and periods/)).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Dashboard information' })).toHaveAttribute('aria-expanded', 'false');
});

test('shows the first-work guide when product creation explicitly starts onboarding', async () => {
  localStorage.setItem('taskrite.onboarding.0.42', 'open');
  render(<DashboardV2 />);
  expect(await screen.findByText('Getting started together')).toBeInTheDocument();
});

test('authorization revalidation hides and inerts mounted content, preserves form and removes revoked widgets', async () => {
  const view = render(<DashboardV2 />);
  await screen.findByText('Customize');
  const input = screen.getByLabelText('Unsaved form');
  fireEvent.change(input, { target: { value: 'keep this draft' } });
  let resolve!: (value: any) => void;
  (fetchCurrentDashboardContext as jest.Mock).mockImplementationOnce(
    () =>
      new Promise(done => {
        resolve = done;
      }),
  );
  mockProduct = { ...mockProduct, validationRevision: 1 };
  view.rerender(<DashboardV2 />);
  await waitFor(() => expect(input.closest('[inert]')).not.toBeNull());
  expect(input.closest('[aria-hidden="true"]')).toHaveStyle({ visibility: 'hidden' });
  await act(async () =>
    resolve({
      activeDepartment: { id: 1, name: 'IT', code: 'IT' },
      permissions: [],
      eligibleWidgets: [],
      layout: { version: 5, widgets: [] },
    }),
  );
  await waitFor(() => expect(input.closest('[inert]')).toBeNull());
  expect(input).toHaveValue('keep this draft');
  expect(mockMount).toHaveBeenCalledTimes(1);
  expect(screen.getByTestId('allowed')).toHaveTextContent('[]');
});

test('network failure during revalidation fails closed', async () => {
  await start();
  (fetchCurrentDashboardContext as jest.Mock).mockRejectedValueOnce(new TypeError('Failed to fetch'));
  fireEvent.click(screen.getByText('Refresh'));
  await screen.findByText('Could not connect to the server. Check your connection.');
  expect(screen.queryByTestId('data')).not.toBeInTheDocument();
});

test('late data from another product/account never becomes visible', async () => {
  let resolveOld!: (value: any) => void;
  (fetchDashboardDataByProduct as jest.Mock).mockImplementationOnce(
    () =>
      new Promise(done => {
        resolveOld = done;
      }),
  );
  const view = render(<DashboardV2 />);
  mockProduct = { ...mockProduct, currentProductId: 99, currentAccountId: 2 };
  (fetchDashboardDataByProduct as jest.Mock).mockResolvedValue({ marker: 'new-scope' });
  view.rerender(<DashboardV2 />);
  await screen.findByText('Customize');
  await act(async () => resolveOld({ marker: 'old-tenant-secret' }));
  expect(screen.getByTestId('data')).toHaveTextContent('new-scope');
  expect(screen.queryByText(/old-tenant-secret/)).not.toBeInTheDocument();
});

test('department filter sends only a chosen real membership and replaces scope data', async () => {
  (fetchCurrentDashboardContext as jest.Mock).mockResolvedValue({
    activeDepartment: { id: 1, name: 'IT', code: 'IT' },
    departments: [
      { id: 1, name: 'IT', code: 'IT' },
      { id: 2, name: 'Finance', code: 'FINANCE' },
    ],
    permissions: [],
    eligibleWidgets: [],
    layout: { version: 2, widgets: [] },
  });
  render(<DashboardV2 />);
  await screen.findByLabelText('Dashboard department');
  fireEvent.change(screen.getByLabelText('Dashboard department'), { target: { value: '2' } });
  await waitFor(() => expect(fetchCurrentDashboardContext).toHaveBeenLastCalledWith(42, 2));
  expect(fetchDashboardDataByProduct).toHaveBeenLastCalledWith(
    42,
    expect.objectContaining({ departmentId: 2, period: 'week' }),
  );
});

test('cross-tab changes refresh persisted layout, but never replace an active draft', async () => {
  await start();
  fireEvent.click(screen.getByText('Change size'));
  act(() =>
    window.dispatchEvent(
      new StorageEvent('storage', { key: 'taskrite:dashboard-layout::1:42:IT', newValue: '{"version":6}' }),
    ),
  );
  expect(screen.getByTestId('draft')).toHaveTextContent('"h":4');
  expect(screen.getByTestId('status')).toHaveTextContent('error');
  expect(fetchCurrentDashboardContext).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByText('Cancel'));
  act(() =>
    window.dispatchEvent(
      new StorageEvent('storage', { key: 'taskrite:dashboard-layout::1:42:IT', newValue: '{"version":7}' }),
    ),
  );
  await waitFor(() => expect(fetchCurrentDashboardContext).toHaveBeenCalledTimes(2));
});

test('realtime bursts coalesce reads and never merge raw event data', async () => {
  const handlers = new Map<string, Function>();
  mockHub = {
    isConnected: false,
    connection: { on: jest.fn((name, handler) => handlers.set(name, handler)), off: jest.fn() },
  };
  render(<DashboardV2 />);
  await screen.findByText('Customize');
  await act(async () => {
    for (let i = 0; i < 10; i++)
      handlers.get('TaskUpdated')!({ ProductId: 42, Title: 'raw event must not be rendered' });
    handlers.get('TaskUpdated')!({ ProductId: 999, Title: 'foreign product' });
  });
  await waitFor(() => expect(fetchDashboardDataByProduct).toHaveBeenCalledTimes(2));
  expect(screen.queryByText(/raw event|foreign product/)).not.toBeInTheDocument();
});

test('a realtime refresh that overtakes the first load still shows the saved layout', async () => {
  const handlers = new Map<string, Function>();
  mockHub = {
    isConnected: false,
    connection: { on: jest.fn((name, handler) => handlers.set(name, handler)), off: jest.fn() },
  };
  let finishFirst!: (data: unknown) => void;
  (fetchDashboardDataByProduct as jest.Mock).mockImplementationOnce(
    () =>
      new Promise(resolve => {
        finishFirst = resolve;
      }),
  );
  render(<DashboardV2 />);
  await waitFor(() => expect(fetchDashboardDataByProduct).toHaveBeenCalledTimes(1));
  await act(async () => handlers.get('TaskUpdated')!({ ProductId: 42 }));
  await screen.findByText('Customize');
  expect(fetchDashboardDataByProduct).toHaveBeenCalledTimes(2);
  await act(async () => finishFirst({}));
  expect(savedWidget()).toMatchObject({ x: 6, y: 2, w: 6, h: 2 });
});

test('retrying a failed first load shows the saved layout', async () => {
  (fetchCurrentDashboardContext as jest.Mock).mockRejectedValueOnce(Object.assign(new Error('down'), { status: 500 }));
  render(<DashboardV2 />);
  fireEvent.click(await screen.findByRole('button', { name: /retry|try again/i }));
  await screen.findByText('Customize');
  expect(savedWidget()).toMatchObject({ x: 6, y: 2, w: 6, h: 2 });
});

test('access invalidation hides content immediately and fresh denial removes the data', async () => {
  const handlers = new Map<string, Function>();
  mockHub = {
    isConnected: false,
    connection: { on: jest.fn((name, handler) => handlers.set(name, handler)), off: jest.fn() },
  };
  render(<DashboardV2 />);
  await screen.findByText('Customize');
  let reject!: (reason: any) => void;
  (fetchCurrentDashboardContext as jest.Mock).mockImplementationOnce(
    () =>
      new Promise((_, fail) => {
        reject = fail;
      }),
  );
  act(() => handlers.get('DashboardAccessChanged')!({ ProductId: 42 }));
  expect(screen.getByTestId('data').closest('[inert]')).not.toBeNull();
  await act(async () => reject(Object.assign(new Error('Revoked'), { status: 403 })));
  await screen.findByText("You don't have permission to view reports.");
  expect(screen.queryByTestId('data')).not.toBeInTheDocument();
});

test('only explicit unsaved version zero uses the new default composition', async () => {
  (fetchCurrentDashboardContext as jest.Mock).mockResolvedValue({
    activeDepartment: { id: 1, name: 'IT', code: 'IT' },
    permissions: [],
    eligibleWidgets: [{ key: 'quick-actions' }],
    layout: { version: 0, rowHeight: 48, widgets: [{ key: 'quick-actions', visible: true, x: 6, y: 2, w: 6, h: 3 }] },
  });
  render(<DashboardV2 />);
  await screen.findByText('Customize');
  expect(screen.getByTestId('row-height')).toHaveTextContent('48');
  expect(screen.getByTestId('default-mode')).toHaveTextContent('true');
  expect(screen.getByTestId('draft')).toHaveTextContent('"w":12');
  expect(screen.getByTestId('draft')).toHaveTextContent('"h":1');
  expect(saveDashboardWidgetPreferences).not.toHaveBeenCalled();
});

test('legacy saved layout keeps old coordinates, scale, and Cancel restores both after Reset', async () => {
  const context = await (fetchCurrentDashboardContext as jest.Mock)();
  context.defaultLayout = {
    version: 0,
    rowHeight: 48,
    widgets: [{ key: 'quick-actions', visible: true, x: 0, y: 0, w: 12, h: 1 }],
  };
  (fetchCurrentDashboardContext as jest.Mock).mockResolvedValue(context);
  await start();
  expect(screen.getByTestId('row-height')).toHaveTextContent('64');
  expect(screen.getByTestId('default-mode')).toHaveTextContent('false');
  fireEvent.click(screen.getByText('Restore'));
  expect(screen.getByTestId('row-height')).toHaveTextContent('48');
  fireEvent.click(screen.getByText('Cancel'));
  expect(screen.getByTestId('row-height')).toHaveTextContent('64');
  expect(screen.getByTestId('draft')).toHaveTextContent('"x":6');
  expect(screen.getByTestId('draft')).toHaveTextContent('"h":2');
});

test('saving a reset persists the new scale explicitly and keeps the stored layout static afterwards', async () => {
  const context = await (fetchCurrentDashboardContext as jest.Mock)();
  context.defaultLayout = {
    version: 0,
    rowHeight: 48,
    widgets: [{ key: 'quick-actions', visible: true, x: 0, y: 0, w: 12, h: 1 }],
  };
  (fetchCurrentDashboardContext as jest.Mock).mockResolvedValue(context);
  (saveDashboardWidgetPreferences as jest.Mock).mockResolvedValue({
    preferences: [{ widgetKey: 'quick-actions', isVisible: true, position: 1, x: 0, y: 0, w: 12, h: 1 }],
    version: 6,
    rowHeight: 48,
  });
  await start();
  fireEvent.click(screen.getByText('Restore'));
  fireEvent.click(screen.getByText('Save'));
  await waitFor(() => expect(screen.getByTestId('editing')).toHaveTextContent('false'));
  expect(saveDashboardWidgetPreferences).toHaveBeenCalledWith(42, 'IT', expect.any(Array), 5, null, 48);
  expect(screen.getByTestId('row-height')).toHaveTextContent('48');
  expect(screen.getByTestId('default-mode')).toHaveTextContent('false');
});
