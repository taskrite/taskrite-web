import React from 'react';
import { act, render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import SupportTicketsRoute from '@/app/routes/supportTicketsRoute';
import { authFetch } from '@/lib/api/apiClient';
import { getT } from '@/i18n';
import { resetSessionScope } from '@/lib/auth/sessionScope';

jest.mock('react-router-dom', () => {
  const { TextEncoder, TextDecoder } = jest.requireActual('util');
  Object.assign(global, { TextEncoder, TextDecoder });
  return jest.requireActual('react-router');
});
jest.mock('@/app/routes/routeConfig', () => ({ SupportTickets: jest.requireActual('../SupportTickets').default }));
jest.mock('@/context/AuthContext', () => {
  const user = { userId: 7, role: 'admin', username: 'Ada', email: 'ada@example.test' };
  return { useAuth: () => ({ user }) };
});
jest.mock('@/context/ProductContext', () => {
  const value = {
    currentProduct: 'Workspace A',
    currentProductId: 1,
    currentAccountId: 10,
    isLoading: false,
    products: [{ id: 1, name: 'Workspace A' }],
    refreshProducts: jest.fn(),
    setCurrentProduct: jest.fn(),
  };
  return { useProduct: () => value };
});
jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
jest.mock('@/context/LanguageContext', () => {
  const t = jest.requireActual('@/i18n').getT('en');
  return { useI18n: () => ({ locale: 'en', t }) };
});
jest.mock('@/context/NotificationContext', () => {
  const addNotification = jest.fn();
  return { useNotification: () => ({ addNotification }) };
});
let mockAuthorizationStatus = 'authorized';
jest.mock('@/context/WorkspaceExperienceContext', () => ({
  useWorkspaceExperience: () => ({ canAccessSmtpSettings: true, authorizationStatus: mockAuthorizationStatus }),
}));
jest.mock('@/hooks/useProductRoles', () => {
  const value = { roles: [], options: [] };
  return { useProductRoles: () => value };
});
jest.mock('@/features/billing/hooks/useBillingOverview', () => {
  const value = { overview: null, refresh: jest.fn() };
  return {
    useBillingOverview: () => value,
    findBillingFeature: () => null,
    findBillingUsage: () => null,
    isUsageAtLimit: () => false,
  };
});
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));

jest.mock('@/context/ChatHubContext', () => ({ useChatHub: () => ({ connection: null, isConnected: false }) }));
jest.mock('react-markdown', () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
jest.mock('remark-gfm', () => ({ __esModule: true, default: () => null }));

const rawTicket = {
  id: 9,
  productId: 1,
  title: 'Network access request',
  description: 'Investigate routing for Finance',
  status: 'open',
  priority: 'high',
  fromDepartmentId: 1,
  toDepartmentId: 2,
  fromDepartment: 'Finance',
  toDepartment: 'IT',
  createdBy: { id: 8, name: 'Grace', department: 'Finance' },
  assignedTo: { id: 7, name: 'Ada' },
  createdAt: '2026-10-15T09:00:00Z',
  updatedAt: '2026-10-15T10:00:00Z',
};
const fetchMock = authFetch as jest.Mock;
const ok = (data: unknown) => ({ ok: true, status: 200, json: async () => data });
let record = { ...rawTicket };
let responses: any[] = [];
let detailStatus = 200;
let releaseReply: (() => void) | undefined;
let replyFailure = false;
beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn();
});
beforeAll(() =>
  Object.defineProperty(globalThis, 'crypto', { configurable: true, value: jest.requireActual('crypto').webcrypto }),
);
beforeEach(() => {
  mockAuthorizationStatus = 'authorized';
  record = { ...rawTicket };
  responses = [];
  detailStatus = 200;
  releaseReply = undefined;
  replyFailure = false;
  fetchMock.mockReset().mockImplementation(async (url: string, options?: RequestInit) => {
    const path = new URL(url, 'http://localhost').pathname;
    if (/\/tickets\/all$/.test(path))
      return ok({
        tickets: [record],
        totalCount: 100,
        summary: {
          totalCount: 100,
          open: 90,
          awaitingResponse: 40,
          slaAtRisk: 12,
          resolvedToday: 8,
          assignedToMe: 20,
          unassigned: 10,
          evaluatedAt: '2026-11-16T12:00:00+03:00',
          timeZone: 'Europe/Istanbul',
        },
      });
    if (/\/tickets\/user-department$/.test(path)) return ok({ found: true, departmentId: 2, department: 'IT' });
    if (/\/tickets\/9\/responses$/.test(path)) {
      if (replyFailure) return { ok: false, status: 500 };
      await new Promise<void>(resolve => {
        releaseReply = resolve;
      });
      responses = [
        {
          id: 1,
          author: { id: 7, name: 'Ada', department: 'IT' },
          content: JSON.parse(String(options?.body)).content,
          createdAt: '2026-10-15T11:00:00Z',
          origin: 'human',
        },
      ];
      return ok({});
    }
    if (/\/tickets\/9$/.test(path)) {
      if (detailStatus !== 200) return { ok: false, status: detailStatus };
      if (options?.method === 'PUT') {
        const body = JSON.parse(String(options.body));
        record = {
          ...record,
          status: body.status,
          assignedTo: body.assignedTo
            ? { id: body.assignedTo, name: body.assignedTo === 10 ? 'Deniz' : 'Ada' }
            : (undefined as any),
        };
      }
      return ok({ ticket: record, responses, attachments: [] });
    }
    if (/\/tickets\/\d+$/.test(path)) return { ok: false, status: 404 };
    if (/\/permissions$/.test(path)) return ok({ canAssignSupportTickets: true });
    if (/\/team$/.test(path)) return ok({ members: [{ userId: 7, userName: 'Ada', roleName: 'Product Manager' }] });
    if (/\/departments$/.test(path))
      return ok([
        { id: 1, name: 'Finance' },
        { id: 2, name: 'IT' },
      ]);
    if (/\/users$/.test(path))
      return ok({
        users: [
          { id: 7, userId: 7, name: 'Ada' },
          { id: 10, userId: 10, name: 'Deniz' },
        ],
      });
    if (/\/history$/.test(path)) return ok({ history: [] });
    return ok([]);
  });
});
function Controls() {
  const location = useLocation(),
    navigate = useNavigate();
  return (
    <>
      <output data-testid="location">
        {location.pathname}
        {location.search}
      </output>
      <button onClick={() => navigate(-1)}>Browser Back</button>
      <button onClick={() => navigate(1)}>Browser Forward</button>
      <button onClick={() => navigate('/crm/support-tickets/10?tab=responses')}>Open fixture ticket B</button>
    </>
  );
}
function mount(url: string, onRender?: React.ProfilerOnRenderCallback) {
  const route = (
    <MemoryRouter initialEntries={[url]}>
      <Controls />
      <Routes>
        <Route path="/crm/support-tickets" element={<SupportTicketsRoute />} />
        <Route path="/crm/support-tickets/:ticketId" element={<SupportTicketsRoute />} />
      </Routes>
    </MemoryRouter>
  );
  return render(
    onRender ? (
      <React.Profiler id="support-queue" onRender={onRender}>
        {route}
      </React.Profiler>
    ) : (
      route
    ),
  );
}

test('same-scope permission revalidation retains the pending reply and blocks a duplicate', async () => {
  function Screen() {
    const [, redraw] = React.useReducer(n => n + 1, 0);
    return (
      <MemoryRouter initialEntries={['/crm/support-tickets/9?tab=responses']}>
        <button
          onClick={() => {
            mockAuthorizationStatus = 'loading';
            redraw();
          }}
        >
          Revalidate fixture permission
        </button>
        <button
          onClick={() => {
            mockAuthorizationStatus = 'authorized';
            redraw();
          }}
        >
          Confirm fixture permission
        </button>
        <Routes>
          <Route path="/crm/support-tickets/:ticketId" element={<SupportTicketsRoute />} />
        </Routes>
      </MemoryRouter>
    );
  }
  render(<Screen />);
  fireEvent.change(await screen.findByPlaceholderText(/reply|response/i), {
    target: { value: 'Pending confirmation' },
  });
  userEvent.click(screen.getByRole('button', { name: /^Send$/ }));
  await waitFor(() => expect(releaseReply).toBeDefined());
  userEvent.click(screen.getByRole('button', { name: 'Revalidate fixture permission' }));
  userEvent.click(screen.getByRole('button', { name: 'Confirm fixture permission' }));
  const editor = await screen.findByPlaceholderText(/reply|response/i);
  expect(editor).toHaveValue('Pending confirmation');
  expect(screen.getByRole('button', { name: /^Send$/ })).toBeDisabled();
  fireEvent.keyDown(editor, { key: 'Enter', ctrlKey: true });
  expect(fetchMock.mock.calls.filter(([url, opts]) => /responses$/.test(url) && opts?.method === 'POST')).toHaveLength(
    1,
  );
  await act(async () => {
    releaseReply?.();
  });
  expect(editor).toHaveValue('');
});

test('creation attachment retry keeps the same ticket, frozen fields and upload key', async () => {
  const fallback = fetchMock.getMockImplementation()!;
  let uploads = 0;
  const keys: string[] = [];
  fetchMock.mockImplementation((url: string, options?: RequestInit) => {
    const path = new URL(url, 'http://localhost').pathname;
    if (/\/tickets$/.test(path) && options?.method === 'POST') return Promise.resolve(ok({ id: 9 }));
    if (/\/cdn\/upload$/i.test(path)) {
      keys.push((options?.headers as Record<string, string>)['Idempotency-Key']);
      uploads++;
      return Promise.resolve(uploads === 1 ? { ok: false, status: 500, json: async () => ({}) } : ok({ id: 100 }));
    }
    return fallback(url, options);
  });
  mount('/crm/support-tickets');
  await screen.findByRole('table');
  userEvent.click(screen.getByRole('button', { name: getT('en')('supportTickets.newTicket') }));
  fireEvent.change(document.getElementById('new-ticket-title')!, { target: { value: 'New request with attachment' } });
  fireEvent.change(document.getElementById('new-ticket-department')!, { target: { value: '1' } });
  fireEvent.change(document.getElementById('new-ticket-files')!, {
    target: { files: [new File(['hello'], 'report.txt', { type: 'text/plain' })] },
  });
  expect(await screen.findByText('report.txt')).toBeInTheDocument();
  fireEvent.submit(screen.getByRole('dialog').querySelector('form')!);
  await waitFor(() => expect(uploads).toBe(1));
  const retry = await screen.findByRole('button', { name: 'Retry files' });
  expect(await screen.findByText(/Request created: SUP-9/)).toBeInTheDocument();
  expect(document.getElementById('new-ticket-title')).toBeDisabled();
  await waitFor(() => expect(retry).toBeEnabled());
  userEvent.click(retry);
  userEvent.click(retry);
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(
    fetchMock.mock.calls.filter(
      ([url, options]) => /\/tickets$/.test(new URL(url, 'http://localhost').pathname) && options?.method === 'POST',
    ),
  ).toHaveLength(1);
  expect(uploads).toBe(2);
  expect(keys[0]).toBe(keys[1]);
});

test('unknown create outcome retries the frozen draft with the same key and body', async () => {
  const fallback = fetchMock.getMockImplementation()!;
  const posts: { key: string; body: unknown }[] = [];
  fetchMock.mockImplementation((url: string, options?: RequestInit) => {
    if (/\/tickets$/.test(new URL(url, 'http://localhost').pathname) && options?.method === 'POST') {
      posts.push({ key: (options.headers as Record<string, string>)['Idempotency-Key'], body: options.body });
      return posts.length === 1
        ? Promise.reject(new TypeError('fixture response lost'))
        : Promise.resolve(ok({ id: 9 }));
    }
    return fallback(url, options);
  });
  mount('/crm/support-tickets');
  await screen.findByRole('table');
  userEvent.click(screen.getByRole('button', { name: getT('en')('supportTickets.newTicket') }));
  fireEvent.change(document.getElementById('new-ticket-title')!, { target: { value: 'Uncertain create' } });
  fireEvent.change(document.getElementById('new-ticket-department')!, { target: { value: '1' } });
  fireEvent.submit(screen.getByRole('dialog').querySelector('form')!);
  await screen.findByText(/Your request may have been saved/);
  await waitFor(() => expect(screen.getByRole('dialog').querySelector('button[type="submit"]')).toBeEnabled());
  expect(document.getElementById('new-ticket-title')).toBeDisabled();
  fireEvent.submit(screen.getByRole('dialog').querySelector('form')!);
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(posts).toHaveLength(2);
  expect(posts[0].key).toMatch(/^[a-f0-9-]{36}$/);
  expect(posts[0]).toEqual(posts[1]);
});

test('a definitive first create validation rejection leaves the draft editable', async () => {
  const fallback = fetchMock.getMockImplementation()!;
  fetchMock.mockImplementation((url: string, options?: RequestInit) =>
    /\/tickets$/.test(new URL(url, 'http://localhost').pathname) && options?.method === 'POST'
      ? Promise.resolve({ ok: false, status: 400, json: async () => ({ error: 'invalid' }) })
      : fallback(url, options),
  );
  mount('/crm/support-tickets');
  await screen.findByRole('table');
  userEvent.click(screen.getByRole('button', { name: getT('en')('supportTickets.newTicket') }));
  fireEvent.change(document.getElementById('new-ticket-title')!, { target: { value: 'Validation fixture' } });
  fireEvent.change(document.getElementById('new-ticket-department')!, { target: { value: '1' } });
  fireEvent.submit(screen.getByRole('dialog').querySelector('form')!);
  await waitFor(() => expect(screen.getByRole('dialog').querySelector('button[type="submit"]')).toBeEnabled());
  expect(document.getElementById('new-ticket-title')).toBeEnabled();
  expect(screen.queryByText(/Your request may have been saved/)).not.toBeInTheDocument();
});

test('directory is full width and detail navigation preserves queue/filter/sort/page through history and return', async () => {
  mount('/crm/support-tickets?queue=department-tickets&priority=high&sort=oldest-waiting&page=3');
  const row = await screen.findByRole('link', { name: /SUP-9 Network access/ });
  expect(row).toHaveAttribute(
    'href',
    '/crm/support-tickets/9?workspace=1&queue=department-tickets&priority=high&sort=oldest-waiting&page=3',
  );
  expect(screen.queryByRole('button', { name: /^Conversation/ })).not.toBeInTheDocument();
  userEvent.click(row);
  expect(await screen.findByRole('heading', { level: 1, name: record.title })).toBeVisible();
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
  userEvent.click(screen.getByRole('button', { name: 'Browser Back' }));
  expect(await screen.findByRole('table')).toBeVisible();
  expect(screen.getByTestId('location')).toHaveTextContent('page=3');
  userEvent.click(screen.getByRole('button', { name: 'Browser Forward' }));
  userEvent.click(await screen.findByRole('link', { name: 'Back to Support Requests' }));
  expect(await screen.findByRole('table')).toBeVisible();
  expect(screen.getByTestId('location')).toHaveTextContent('priority=high&sort=oldest-waiting&page=3');
});

test('the queue sends ordered status filters, encoded search, and one scoped GET', async () => {
  mount(
    '/crm/support-tickets?queue=department-tickets&status=resolved&status=open&priority=high&q=+Needle+%26+Thread+&sort=oldest-waiting&page=3',
  );
  expect(await screen.findByRole('link', { name: /SUP-9 Network access/ })).toBeVisible();

  const reads = fetchMock.mock.calls.filter(([url]) => new URL(url).pathname.endsWith('/tickets/all'));
  expect(reads).toEqual([
    [
      expect.stringMatching(
        /\/api\/products\/1\/tickets\/all\?page=3&pageSize=6&scope=department-tickets&status=resolved&status=open&priority=high&search=Needle\+%26\+Thread&sort=oldest-waiting$/,
      ),
      { signal: expect.any(AbortSignal) },
    ],
  ]);
});

test('KPI scopes keep search and priority, reset pagination and use server ordering', async () => {
  mount('/crm/support-tickets?q=Needle&priority=high&page=3');
  // This row is deliberately returned by the mock server despite not matching the local search text.
  expect(await screen.findByRole('link', { name: /SUP-9 Network access/ })).toBeVisible();
  userEvent.click(await screen.findByRole('button', { name: 'SLA Risk 12' }));
  await waitFor(() =>
    expect(
      fetchMock.mock.calls.some(([url]) => {
        const query = new URL(url, 'http://localhost').searchParams;
        return (
          query.get('scope') === 'sla-at-risk' &&
          query.get('search') === 'Needle' &&
          query.get('priority') === 'high' &&
          query.get('page') === '1'
        );
      }),
    ).toBe(true),
  );
  expect(screen.getByTestId('location')).toHaveTextContent('q=Needle');
  expect(screen.getByTestId('location')).not.toHaveTextContent('page=3');
  userEvent.click(await screen.findByRole('button', { name: 'Priority' }));
  await waitFor(() =>
    expect(
      fetchMock.mock.calls.some(
        ([url]) => new URL(url, 'http://localhost').searchParams.get('sort') === 'highest-priority',
      ),
    ).toBe(true),
  );
});

test('a late prior queue response cannot replace a newer queue or its KPIs', async () => {
  const fallback = fetchMock.getMockImplementation()!;
  let finishOld: ((value: unknown) => void) | undefined;
  let oldSignal: AbortSignal | null | undefined;
  const responseSummary = {
    totalCount: 5,
    open: 4,
    awaitingResponse: 2,
    slaAtRisk: 1,
    resolvedToday: 0,
    assignedToMe: 0,
    unassigned: 5,
  };
  fetchMock.mockImplementation((url: string, options?: RequestInit) => {
    const parsed = new URL(url, 'http://localhost');
    if (/\/tickets\/all$/.test(parsed.pathname)) {
      if (parsed.searchParams.get('scope') === 'unassigned')
        return Promise.resolve(
          ok({
            tickets: [{ ...record, title: 'Newest accepted', assignedTo: null }],
            totalCount: 5,
            summary: responseSummary,
          }),
        );
      oldSignal = options?.signal;
      return new Promise(resolve => {
        finishOld = resolve;
      });
    }
    return fallback(url, options);
  });
  mount('/crm/support-tickets');
  await waitFor(() => expect(finishOld).toBeDefined());
  userEvent.click(screen.getByRole('button', { name: 'Unassigned' }));
  expect(await screen.findByRole('link', { name: /Newest accepted/ })).toBeVisible();
  expect(oldSignal?.aborted).toBe(true);
  await act(async () => {
    finishOld?.(
      ok({
        tickets: [{ ...record, title: 'Stale response' }],
        totalCount: 999,
        summary: { ...responseSummary, open: 999 },
      }),
    );
  });
  expect(screen.queryByRole('link', { name: /Stale response/ })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Open Requests 4' })).toBeEnabled();
});

test('characterizes five deferred Support sort interactions', async () => {
  const fallback = fetchMock.getMockImplementation()!;
  const summary = {
    totalCount: 18,
    open: 18,
    awaitingResponse: 0,
    slaAtRisk: 0,
    resolvedToday: 0,
    assignedToMe: 0,
    unassigned: 18,
  };
  const response = (title: string) => ok({ tickets: [{ ...record, title }], totalCount: 18, summary });
  let release: (() => void) | undefined;
  let requestStart = 0;
  let requestComplete = 0;
  let commits = 0;
  let calls = 0;
  fetchMock.mockImplementation(async (url, options) => {
    if (!new URL(url).pathname.endsWith('/tickets/all')) return fallback(url, options);
    expect(options?.signal).toBeInstanceOf(AbortSignal);
    calls++;
    if (calls === 1) return response('Initial result');
    requestStart = performance.now();
    const title = `Result ${calls - 1}`;
    return new Promise(resolve => {
      release = () => {
        requestComplete = performance.now();
        resolve(response(title));
      };
    });
  });

  const view = mount('/crm/support-tickets', () => {
    commits++;
  });
  await screen.findByRole('link', { name: /Initial result/ });
  const samples = [];
  for (let index = 1; index <= 5; index++) {
    const sort = screen.getByRole('button', { name: index % 2 === 1 ? 'Priority' : 'Updated' });
    sort.focus();
    const before = { calls, commits };
    release = undefined;
    const interactionStart = performance.now();
    fireEvent.click(sort);
    await screen.findByText('Loading queue…');
    const firstFeedbackDom = performance.now();
    expect(screen.queryByRole('link', { name: /Initial result|Result \d/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/0 matching/)).not.toBeInTheDocument();
    const during = {
      sameSortButton: sort.isConnected,
      focusKept: document.activeElement === sort,
      placeholders: view.container.querySelectorAll(
        '.ticket-directory-table tbody tr[aria-hidden="true"], .support-table-scroll .space-y-2[aria-hidden="true"] > div',
      ).length,
      queueNodes: view.container.querySelectorAll('.support-table-scroll *').length,
    };
    expect(during).toMatchObject({ sameSortButton: true, focusKept: true, placeholders: 6 });
    expect(release).toBeDefined();
    await act(async () => release?.());
    expect(await screen.findByRole('link', { name: new RegExp(`Result ${index}`) })).toBeVisible();
    const contentUsableDom = performance.now();
    expect(calls - before.calls).toBe(1);
    samples.push({
      ...during,
      calls: calls - before.calls,
      commits: commits - before.commits,
      feedbackMs: firstFeedbackDom - interactionStart,
      requestStartMs: requestStart - interactionStart,
      requestCompleteMs: requestComplete - interactionStart,
      usableMs: contentUsableDom - interactionStart,
    });
  }
  console.info('P2_SUPPORT_TRACE', JSON.stringify(samples));
});

test('pagination keeps its control focused while pending and distinguishes error, retry, and empty', async () => {
  const fallback = fetchMock.getMockImplementation()!;
  const pending: Array<(response: unknown) => void> = [];
  fetchMock.mockImplementation(async (url, options) => {
    const request = new URL(url);
    const isDeferredQueue =
      request.pathname.endsWith('/tickets/all') &&
      (request.searchParams.get('page') === '2' || request.searchParams.get('sort') === 'highest-priority');
    if (!isDeferredQueue) return fallback(url, options);
    return new Promise(resolve => {
      pending.push(resolve);
    });
  });
  mount('/crm/support-tickets');
  await screen.findByRole('link', { name: /Network access/ });
  const next = screen.getByRole('button', { name: 'Next' });
  next.focus();
  userEvent.keyboard('{Enter}');
  expect(await screen.findByText('Loading queue…')).toBeInTheDocument();
  expect(next).toHaveFocus();
  expect(next).toHaveAttribute('aria-disabled', 'true');
  expect(screen.getByText('Page 2')).toBeInTheDocument();
  userEvent.keyboard('{Enter}');
  expect(pending).toHaveLength(1);
  expect(screen.queryByRole('link', { name: /Network access/ })).not.toBeInTheDocument();
  expect(screen.queryByText(/there are no requests|no requests match/i)).not.toBeInTheDocument();

  await act(async () => {
    pending[0]({ ok: false, status: 500 });
  });
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  expect(screen.queryByText(/there are no requests|no requests match/i)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('Loading queue…')).toBeInTheDocument();
  expect(pending).toHaveLength(2);
  await act(async () => {
    pending[1](ok({ tickets: [record], totalCount: 18 }));
  });
  await screen.findByRole('link', { name: /Network access/ });

  fireEvent.click(screen.getByRole('button', { name: 'Priority' }));
  expect(await screen.findByText('Loading queue…')).toBeInTheDocument();
  await act(async () => {
    pending[2](ok({ tickets: [], totalCount: 0 }));
  });
  expect(await screen.findByText('There are no requests in this queue.')).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('preview stays in directory, loads only ticket detail, closes on Escape and restores focus', async () => {
  mount('/crm/support-tickets');
  const preview = await screen.findByRole('button', { name: 'Quick preview SUP-9' });
  fetchMock.mockClear();
  userEvent.click(preview);
  expect(await screen.findByRole('dialog', { name: 'Quick preview' })).toBeVisible();
  expect(await screen.findByRole('heading', { name: record.title })).toBeVisible();
  expect(screen.getByRole('table', { hidden: true })).toBeInTheDocument();
  expect(fetchMock.mock.calls.every(([url]) => /\/tickets\/9$/.test(url))).toBe(true);
  userEvent.keyboard('{esc}');
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  await waitFor(() => expect(preview).toHaveFocus());
});

test('direct detail and active tab survive reload and do not depend on the queue page', async () => {
  const view = mount('/crm/support-tickets/9?tab=responses');
  expect(await screen.findByPlaceholderText(/reply|response/i)).toBeVisible();
  expect(fetchMock.mock.calls.some(([url]) => /\/tickets\/all/.test(url))).toBe(false);
  view.unmount();
  mount('/crm/support-tickets/9?tab=responses');
  expect(await screen.findByPlaceholderText(/reply|response/i)).toBeVisible();
});

test.each(['abc', '0', '999'])('invalid/deleted ticket %s shows a return path without another entity', async id => {
  mount(`/crm/support-tickets/${id}`);
  expect(await screen.findByRole('heading', { name: 'Record not found' })).toBeVisible();
  expect(screen.queryByRole('heading', { name: record.title })).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Back to Support Requests' })).toBeVisible();
});

test('denied detail is explicit and does not render operational controls', async () => {
  detailStatus = 403;
  mount('/crm/support-tickets/9');
  expect(await screen.findByRole('heading', { name: 'This record is not available to your account' })).toBeVisible();
  expect(screen.queryByRole('button', { name: /^Resolve$/ })).not.toBeInTheDocument();
});

test('reply waits for completion, prevents duplicate submit and refreshes conversation', async () => {
  mount('/crm/support-tickets/9?tab=responses');
  const editor = await screen.findByPlaceholderText(/reply|response/i);
  fireEvent.change(editor, { target: { value: 'Network restored' } });
  userEvent.click(screen.getByRole('button', { name: /^Send$/ }));
  userEvent.click(screen.getByRole('button', { name: /^Send$/ }));
  expect(fetchMock.mock.calls.filter(([url, opts]) => /responses$/.test(url) && opts?.method === 'POST')).toHaveLength(
    1,
  );
  expect(screen.getByRole('button', { name: /^Send$/ })).toBeDisabled();
  await waitFor(() => expect(releaseReply).toBeDefined());
  releaseReply?.();
  await waitFor(() => expect(editor).toHaveValue(''));
  expect(await screen.findByText('Network restored')).toBeVisible();
});

test('failed reply preserves the draft and enables retry', async () => {
  replyFailure = true;
  mount('/crm/support-tickets/9?tab=responses');
  const editor = await screen.findByPlaceholderText(/reply|response/i);
  fireEvent.change(editor, { target: { value: 'Keep this draft' } });
  userEvent.click(screen.getByRole('button', { name: /^Send$/ }));
  await waitFor(() => expect(screen.getByRole('button', { name: /^Send$/ })).toBeEnabled());
  expect(editor).toHaveValue('Keep this draft');
});

test('receipt-aware support replies reuse the same key after a lost acknowledgement and rotate after editing', async () => {
  const fallback = fetchMock.getMockImplementation()!;
  const posts: { key?: string; content: string }[] = [];
  fetchMock.mockImplementation(async (url: string, options?: RequestInit) => {
    const path = new URL(url, 'http://localhost').pathname;
    if (/\/tickets\/9\/responses$/.test(path) && options?.method === 'POST') {
      const key = new Headers(options.headers).get('Idempotency-Key') ?? undefined;
      posts.push({ key, content: JSON.parse(String(options.body)).content });
      if (posts.length === 1) throw new DOMException('', 'TimeoutError');
      if (posts.length === 2) return ok({});
      return ok({ id: 102 });
    }
    const result = await fallback(url, options);
    return /\/tickets\/9$/.test(path)
      ? { ...result, headers: new Headers({ 'Support-Reply-Idempotency': 'v1' }) }
      : result;
  });

  mount('/crm/support-tickets/9?tab=responses');
  const editor = await screen.findByPlaceholderText(/reply|response/i);
  const send = () => userEvent.click(screen.getByRole('button', { name: /^Send$/ }));
  const unknown = /could not confirm whether your reply was sent/i;
  fireEvent.change(editor, { target: { value: 'First intent' } });
  send();
  await screen.findByText(unknown);
  expect(editor).toHaveValue('First intent');
  expect(posts).toHaveLength(1);
  expect(posts[0].key).toMatch(/^[0-9a-f-]{36}$/i);
  send();
  await screen.findByText(unknown);
  expect(editor).toHaveValue('First intent');
  expect(posts[1]).toEqual(posts[0]);
  send();
  await waitFor(() => expect(editor).toHaveValue(''));
  expect(posts[2]).toEqual(posts[0]);

  fireEvent.change(editor, { target: { value: 'An edited intent' } });
  send();
  await waitFor(() => expect(editor).toHaveValue(''));
  expect(posts[3]).toEqual({ key: expect.any(String), content: 'An edited intent' });
  expect(posts[3].key).not.toEqual(posts[0].key);
});

test('a reply acknowledgement preserves newer text and uses one detail and history refresh', async () => {
  mount('/crm/support-tickets/9?tab=responses');
  const editor = await screen.findByPlaceholderText(/reply|response/i);
  fireEvent.change(editor, { target: { value: 'First draft' } });
  fireEvent.keyDown(editor, { key: 'Enter', ctrlKey: true });
  await waitFor(() => expect(releaseReply).toBeDefined());
  fireEvent.change(editor, { target: { value: 'Newer draft' } });
  const callStart = fetchMock.mock.calls.length;
  await act(async () => {
    releaseReply?.();
  });
  expect(editor).toHaveValue('Newer draft');
  const reads = fetchMock.mock.calls.slice(callStart).map(([url]) => new URL(url, 'http://localhost').pathname);
  expect(reads.filter(path => /\/tickets\/9(?:\/history)?$/.test(path))).toEqual([
    '/api/products/1/tickets/9',
    '/api/products/1/tickets/9/history',
  ]);
});

test('an old session acknowledgement cannot clear the new session draft or refresh its ticket', async () => {
  mount('/crm/support-tickets/9?tab=responses');
  fireEvent.change(await screen.findByPlaceholderText(/reply|response/i), { target: { value: 'Old session draft' } });
  userEvent.click(screen.getByRole('button', { name: /^Send$/ }));
  await waitFor(() => expect(releaseReply).toBeDefined());
  await act(async () => {
    resetSessionScope();
  });
  const editor = await screen.findByPlaceholderText(/reply|response/i);
  expect(editor).toHaveValue('');
  fireEvent.change(editor, { target: { value: 'Current session draft' } });
  const start = fetchMock.mock.calls.length;
  await act(async () => {
    releaseReply?.();
  });
  expect(editor).toHaveValue('Current session draft');
  expect(fetchMock.mock.calls.slice(start).filter(([url]) => /\/tickets\/9(?:\/history)?$/.test(url))).toHaveLength(0);
});

test.each([200, 503, 'timeout'] as const)(
  'isolates two ticket reply drafts when A completes with %s',
  async outcome => {
    const fallback = fetchMock.getMockImplementation()!;
    const posts: number[] = [];
    const complete = new Map<number, () => void>();
    fetchMock.mockImplementation(async (url: string, options?: RequestInit) => {
      const path = new URL(url, 'http://localhost').pathname;
      const replyId = /\/tickets\/(9|10)\/responses$/.exec(path);
      if (replyId && options?.method === 'POST') {
        const id = Number(replyId[1]);
        posts.push(id);
        await new Promise<void>(resolve => {
          complete.set(id, resolve);
        });
        if (id === 9 && outcome === 'timeout') throw new DOMException('', 'TimeoutError');
        return id === 9 && outcome === 503 ? { ...ok({}), ok: false, status: 503 } : ok({});
      }
      if (/\/tickets\/10$/.test(path))
        return ok({ ticket: { ...record, id: 10, title: 'Ticket B' }, responses: [], attachments: [] });
      return fallback(url, options);
    });

    mount('/crm/support-tickets/9?tab=responses');
    const editor = () => screen.findByPlaceholderText(/reply|response/i);
    const send = () => screen.getByRole('button', { name: /^Send$/ });
    fireEvent.change(await editor(), { target: { value: 'Draft A' } });
    userEvent.click(send());
    userEvent.click(screen.getByRole('button', { name: 'Open fixture ticket B' }));
    fireEvent.change(await editor(), { target: { value: 'Draft B' } });
    userEvent.click(send());
    expect(posts).toEqual([9, 10]);
    userEvent.click(screen.getByRole('button', { name: 'Browser Back' }));
    const returned = await editor();
    expect(returned).toHaveValue('Draft A');
    expect(send()).toBeDisabled();
    fireEvent.keyDown(returned, { key: 'Enter', ctrlKey: true });
    expect(posts).toEqual([9, 10]);

    userEvent.click(screen.getByRole('button', { name: 'Browser Forward' }));
    expect(await editor()).toHaveValue('Draft B');
    const start = fetchMock.mock.calls.length;
    await act(async () => {
      complete.get(9)?.();
    });
    expect(await editor()).toHaveValue('Draft B');
    expect(send()).toBeDisabled();
    expect(fetchMock.mock.calls.slice(start).filter(([url]) => /\/tickets\/9(?:\/history)?$/.test(url))).toHaveLength(
      0,
    );
    await act(async () => {
      complete.get(10)?.();
    });
    expect(await editor()).toHaveValue('');

    userEvent.click(screen.getByRole('button', { name: 'Browser Back' }));
    expect(await editor()).toHaveValue(outcome === 200 ? '' : 'Draft A');
    if (outcome !== 200) expect(screen.getByText(/could not confirm whether your reply was sent/i)).toBeVisible();
    expect(posts).toEqual([9, 10]);
  },
);

test('resolve keeps the detail route and removes the redundant resolve action', async () => {
  mount('/crm/support-tickets/9');
  userEvent.click(await screen.findByRole('button', { name: /^Resolve$/ }));
  await waitFor(() => expect(record.status).toBe('resolved'));
  await waitFor(() => expect(screen.queryByRole('button', { name: /^Resolve$/ })).not.toBeInTheDocument());
  expect(screen.getByTestId('location')).toHaveTextContent('/crm/support-tickets/9');
});

test('assignment uses receiving-department users and inspector can collapse independently', async () => {
  mount('/crm/support-tickets/9');
  await screen.findByRole('heading', { name: record.title });
  expect(screen.getByRole('tab', { name: /^Conversation/ })).toHaveAttribute('aria-selected', 'true');
  userEvent.click(await screen.findByRole('button', { name: 'More actions' }));
  userEvent.click(await screen.findByRole('menuitem', { name: 'Assign' }));
  const dialog = await screen.findByRole('dialog', { name: 'Ticket inspector' });
  expect(dialog).toBeVisible();
  userEvent.click(await screen.findByRole('button', { name: /Deniz/ }));
  await waitFor(() => expect(record.assignedTo?.name).toBe('Deniz'));
  userEvent.keyboard('{esc}');
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  userEvent.click(screen.getByRole('button', { name: 'Hide panel' }));
  expect(screen.getByRole('button', { name: 'Show panel' })).toBeVisible();
});

test('the reply composer offers no internal note control', async () => {
  mount('/crm/support-tickets/9?tab=responses');
  await screen.findByPlaceholderText(/reply|response/i);
  expect(screen.queryByRole('button', { name: /Internal note/ })).not.toBeInTheDocument();
});
