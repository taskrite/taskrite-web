import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import Clockwork from '../Clockwork';
import { LanguageProvider } from '@/context/LanguageContext';
import { authFetch } from '@/lib/api/apiClient';
import { WORKSPACE_AUTHORIZATION_CHANGED_EVENT } from '@/lib/auth/workspaceAuthorizationEvents';

// The whole page with its real workspaces and dialogs; only the network and the app contexts are replaced.
let mockSearch = '';
let mockProductId: number | null = 1;
let mockRerender = () => {};
const mockAddNotification = jest.fn();
const mockNavigate = (to: { search: string }) => {
  mockSearch = to.search;
  mockRerender();
};

jest.mock('react-router-dom', () => ({
  useLocation: () => ({ pathname: '/clockwork', search: mockSearch }),
  useNavigate: () => mockNavigate,
}));
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { userId: 10 } }) }));
jest.mock('@/context/ProductContext', () => ({
  useProduct: () => ({
    currentProduct: mockProductId ? `Product ${mockProductId}` : '',
    currentProductId: mockProductId,
    currentAccountId: 1,
  }),
}));
jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
jest.mock('@/context/NotificationContext', () => ({
  useNotification: () => ({ addNotification: mockAddNotification }),
}));

const worklog = (id: number, developerId: number, task: string) => ({
  id,
  task,
  project: 'TaskRite',
  category: 'development',
  hours: 1.5,
  date: '2026-11-17T00:00:00',
  notes: '',
  developer: developerId === 10 ? 'Ada' : 'Grace',
  developerId,
  startTime: '09:00',
  endTime: '10:30',
});

type Sent = { method: string; path: string; body?: Record<string, unknown> };
let sent: Sent[] = [];
/** Status per "METHOD path part"; everything else succeeds. */
let failures: Record<string, number> = {};
let saveGate: Promise<void> | null = null;

async function respond(url: string, init: RequestInit = {}) {
  const path = url.replace(/^https?:\/\/[^/]+/, '');
  const method = init.method ?? 'GET';
  sent.push({ method, path, body: init.body ? JSON.parse(String(init.body)) : undefined });
  if (method !== 'GET' && saveGate) await saveGate;
  const status = Object.entries(failures).find(([key]) => `${method} ${path}`.includes(key))?.[1] ?? 200;
  let body: unknown = [];
  if (path.includes('/team')) body = [{ userId: 10, name: 'Ada', roleName: 'Backend Developer' }];
  else if (path.startsWith('/api/timeentries')) body = [worklog(1, 10, 'Own work'), worklog(2, 11, 'Other work')];
  return { ok: status < 400, status, json: async () => body };
}

const loads = () => sent.filter(request => request.method === 'GET' && request.path.startsWith('/api/timeentries'));
const changes = () => sent.filter(request => request.method !== 'GET');
const dialog = () => within(screen.getByRole('dialog'));
const formTask = () => dialog().getByRole('combobox', { name: /Task/ });

async function openPage() {
  mockSearch = '?start=2026-11-15&end=2026-11-21&week=2026-11-15';
  const Page = () => {
    const [, update] = React.useReducer((count: number) => count + 1, 0);
    mockRerender = update;
    return (
      <LanguageProvider initialLocale="en">
        <Clockwork />
      </LanguageProvider>
    );
  };
  render(<Page />);
  await screen.findByRole('button', { name: 'Own work' });
}

async function chooseAction(rowIndex: number, name: RegExp) {
  fireEvent.click(screen.getAllByRole('button', { name: 'Worklog actions' })[rowIndex]);
  fireEvent.click(screen.getByRole('menuitem', { name }));
  await screen.findByRole('dialog');
}

async function openNewForm() {
  fireEvent.click(screen.getAllByRole('button', { name: 'Log Time' })[0]);
  await screen.findByRole('dialog');
}

beforeEach(() => {
  sent = [];
  failures = {};
  saveGate = null;
  mockProductId = 1;
  localStorage.clear();
  mockAddNotification.mockReset();
  (authFetch as jest.Mock).mockImplementation(respond);
  (global as { ResizeObserver?: unknown }).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

test('an incomplete worklog is not sent and a complete one is saved and reloaded', async () => {
  await openPage();
  await openNewForm();
  fireEvent.submit(document.querySelector('form')!);
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  expect(changes()).toEqual([]);

  fireEvent.change(formTask(), { target: { value: '  Planning  ' } });
  const loadsBefore = loads().length;
  fireEvent.submit(document.querySelector('form')!);

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(changes()).toHaveLength(1);
  expect(changes()[0]).toMatchObject({
    method: 'POST',
    body: { productId: 1, project: 'Product 1', task: 'Planning', hours: 1, startTime: '09:00', endTime: '10:00' },
  });
  expect(loads()).toHaveLength(loadsBefore + 1);
  expect(mockAddNotification).toHaveBeenCalledTimes(1);
});

test('a failed change keeps the dialog open with its error', async () => {
  await openPage();
  await chooseAction(0, /Edit/);
  failures = { PUT: 500 };
  fireEvent.submit(document.querySelector('form')!);

  expect(await dialog().findByRole('alert')).toBeInTheDocument();
  expect(changes()[0]).toMatchObject({ method: 'PUT', path: '/api/timeentries/1' });
  expect(mockAddNotification).not.toHaveBeenCalled();
});

test('only the own worklogs can be changed or deleted', async () => {
  await openPage();
  fireEvent.click(screen.getAllByRole('button', { name: 'Worklog actions' })[1]);
  expect(screen.queryByRole('menuitem', { name: /Edit|Delete/ })).toBeNull();
});

test('losing access while deleting clears the worklogs and closes every dialog', async () => {
  await openPage();
  await chooseAction(0, /Delete/);
  failures = { 'GET /api/timeentries': 403 };
  fireEvent.click(dialog().getByRole('button', { name: 'Delete worklog' }));

  await screen.findByRole('alert');
  expect(changes()[0]).toMatchObject({ method: 'DELETE', path: '/api/timeentries/1' });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.queryByText('Own work')).toBeNull();
  // The deletion is not reported as finished to someone who may no longer see the worklogs.
  expect(mockAddNotification).not.toHaveBeenCalled();
});

test.each([
  [
    'another product',
    () => {
      mockProductId = 2;
      mockRerender();
    },
  ],
  [
    'changed permissions',
    () =>
      void window.dispatchEvent(new CustomEvent(WORKSPACE_AUTHORIZATION_CHANGED_EVENT, { detail: { productId: 1 } })),
  ],
])('a save that ends after a switch to %s stays silent', async (_name, change) => {
  await openPage();
  await openNewForm();
  fireEvent.change(formTask(), { target: { value: 'Planning' } });
  let release!: () => void;
  saveGate = new Promise(resolve => {
    release = resolve;
  });
  fireEvent.submit(document.querySelector('form')!);
  await waitFor(() => expect(changes()).toHaveLength(1));

  act(change);
  expect(screen.queryByRole('dialog')).toBeNull();
  await screen.findByRole('button', { name: 'Own work' });
  const loadsBefore = loads().length;
  await act(async () => release());

  expect(mockAddNotification).not.toHaveBeenCalled();
  expect(loads()).toHaveLength(loadsBefore);
});

test('filters are written to the URL and reset together', async () => {
  await openPage();
  fireEvent.change(screen.getByRole('combobox', { name: /Category/ }), { target: { value: 'design' } });
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'own' } });
  expect(mockSearch).toContain('category=design');
  expect(mockSearch).toContain('q=own');

  fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
  expect(mockSearch).not.toMatch(/category=|q=/);
  await screen.findByRole('button', { name: 'Own work' });
});
