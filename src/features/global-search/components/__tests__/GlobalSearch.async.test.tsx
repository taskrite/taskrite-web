import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GlobalSearch } from '../GlobalSearch';
import { useAuth } from '@/context/AuthContext';
import { useProduct } from '@/context/ProductContext';
import { useWorkspaceExperience } from '@/context/WorkspaceExperienceContext';
import { authFetch } from '@/lib/api/apiClient';
import { resetSessionScope } from '@/lib/auth/sessionScope';

const mockNavigate = jest.fn();
let mockLocation = { pathname: '/crm/dashboard', search: '' };
jest.mock('react-router-dom', () => ({ useNavigate: () => mockNavigate, useLocation: () => mockLocation }));
jest.mock('@/context/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('@/context/ProductContext', () => ({ useProduct: jest.fn() }));
jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
jest.mock('@/context/LanguageContext', () => ({ useI18n: () => ({ locale: 'en' }) }));
jest.mock('@/context/WorkspaceExperienceContext', () => ({ useWorkspaceExperience: jest.fn() }));
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
// Most assertions match translation keys. Strings that used to be inline `tr ? ... : ...` text are asserted
// in English, so those keys resolve to the English locale.
const mockEnglishKeys = new Set([
  'ui.globalSearch.globalSearchCommandCenter',
  'ui.globalSearch.suggestedNavigation',
  'ui.globalSearch.searchResults',
  'ui.globalSearch.close',
  'ui.globalSearch.retry',
  'ui.globalSearch.all',
  'ui.globalSearch.chooseProject',
  'ui.globalSearch.back',
  'ui.globalSearch.changeProject',
  'ui.globalSearch.projectAccessCouldNot',
  'ui.globalSearch.checkingProjectAccess',
  'ui.globalSearch.searching',
  'ui.globalSearch.someSourcesCouldNot',
  'ui.globalSearch.recordType',
  'ui.globalSearch.command',
  'ui.globalSearch.titleAssigneeTaskProperties',
  'ui.globalSearch.requestHelpDepartment',
  'ui.globalSearch.navigate',
  'ui.globalSearch.open',
  'ui.globalSearch.actions',
  'ui.globalSearch.shortcuts',
  'ui.globalSearch.searchCommandCenter',
  'ui.globalSearch.newTask',
  'ui.globalSearch.list',
  'ui.globalSearch.keyboardShortcuts',
  'ui.globalSearch.shortcutsOffInsideText',
]);
jest.mock('@/i18n', () => {
  const en = jest.requireActual('@/i18n/locales/en').default;
  const lookup = (key: string) =>
    key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], en);
  return {
    translate: (_: string, key: string) => (mockEnglishKeys.has(key) ? lookup(key) : key),
    // translateFor strings were inline English text before; tests assert them in English.
    translateFor: (_: boolean, key: string) => (typeof lookup(key) === 'string' ? lookup(key) : key),
  };
});
jest.mock('@/components/icons/SidebarIcon', () => ({ SidebarIcon: () => <span /> }));
jest.mock('@/features/accounts/components/WorkspaceProductPicker', () => ({
  __esModule: true,
  default: ({ onSelect }: { onSelect: (id: number) => void }) => (
    <button onClick={() => onSelect(2)}>Choose project two</button>
  ),
}));
const auth = useAuth as jest.Mock,
  product = useProduct as jest.Mock,
  experience = useWorkspaceExperience as jest.Mock,
  fetchMock = authFetch as jest.Mock;
function deferred() {
  let resolve!: (value: Response) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<Response>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
const response = (title: string, id = 1) =>
  ({ ok: true, json: async () => [{ id, title, status: 'open', priority: 'medium' }] }) as Response;
function open() {
  act(() => window.dispatchEvent(new Event('open-global-search')));
}
function search(term: string) {
  fireEvent.change(screen.getByRole('combobox'), { target: { value: term } });
}
// Record results only; "new" also matches the "Create task" command, which is covered separately.
const resultOptions = () => screen.getAllByRole('option').filter(option => !option.id.includes('-command-'));
async function close() {
  fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
}
beforeEach(() => {
  auth.mockReturnValue({ user: { userId: 1 } });
  product.mockReturnValue({
    currentProductId: 1,
    currentAccountId: 1,
    currentProduct: 'Project one',
    setCurrentProduct: jest.fn(),
  });
  experience.mockReturnValue({
    isRestrictedSupportUser: false,
    authorizationStatus: 'authorized',
    productRoleName: 'Software Developer',
    canAccessDeliveryControl: false,
  });
  fetchMock.mockReset();
  mockNavigate.mockReset();
  mockLocation = { pathname: '/crm/dashboard', search: '' };
  Object.assign(global, {
    ResizeObserver: class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  });
});

test('opens with Ctrl/Cmd+K, focuses search, restores focus, and preserves the query on reopen', async () => {
  fetchMock.mockResolvedValue(response('billing'));
  const trigger = document.createElement('button');
  document.body.appendChild(trigger);
  trigger.focus();
  render(<GlobalSearch />);
  fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
  await waitFor(() => expect(screen.getByRole('combobox')).toHaveFocus());
  expect(screen.getByText('Suggested navigation')).toBeVisible();
  expect(fetchMock).not.toHaveBeenCalled();
  search('billing');
  await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(3));
  await close();
  await waitFor(() => expect(trigger).toHaveFocus());
  fireEvent.keyDown(window, { key: 'k', metaKey: true });
  expect(screen.getByRole('combobox')).toHaveValue('billing');
  trigger.remove();
});

test.each(['product', 'account', 'session', 'logout', 'close'])(
  '%s invalidates search responses even if abort is ignored',
  async change => {
    const old = Array.from({ length: 3 }, deferred);
    old.forEach(request => fetchMock.mockReturnValueOnce(request.promise));
    fetchMock.mockImplementation(async () => response('new'));
    const view = render(<GlobalSearch />);
    open();
    search('old');
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
    const signal = fetchMock.mock.calls[0][1].signal;
    if (change === 'product') product.mockReturnValue({ currentProductId: 2, currentAccountId: 1 });
    if (change === 'account') product.mockReturnValue({ currentProductId: 1, currentAccountId: 2 });
    if (change === 'logout') auth.mockReturnValue({ user: null });
    if (change === 'session') act(() => resetSessionScope());
    if (change === 'close') {
      await close();
      open();
    }
    view.rerender(<GlobalSearch />);
    if (change !== 'logout') {
      search('new');
      await waitFor(() => expect(resultOptions()).toHaveLength(3));
    }
    expect(signal.aborted).toBe(true);
    await act(async () => {
      old.forEach(request => request.resolve(response('old')));
    });
    expect(screen.queryByText('old')).not.toBeInTheDocument();
  },
);

test('debounces rapid input and rejects older successes and failures', async () => {
  const old = Array.from({ length: 3 }, deferred);
  old.forEach(request => fetchMock.mockReturnValueOnce(request.promise));
  fetchMock.mockImplementation(async () => response('new result'));
  const view = render(<GlobalSearch />);
  open();
  search('old');
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
  search('n');
  search('ne');
  search('new');
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(6));
  await waitFor(() => expect(resultOptions()).toHaveLength(3));
  await act(async () => {
    old[0].resolve(response('old result'));
    old[1].reject(new Error('old failure'));
    old[2].resolve(response('old result'));
  });
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.queryByText('old result')).not.toBeInTheDocument();
  const signal = fetchMock.mock.calls[3][1].signal;
  view.unmount();
  expect(signal.aborted).toBe(true);
});

test('shows source failures with retry and keeps the successful results', async () => {
  fetchMock
    .mockResolvedValueOnce({ ok: false })
    .mockResolvedValueOnce(response('billing ticket'))
    .mockRejectedValueOnce(new Error('unavailable'));
  render(<GlobalSearch />);
  open();
  search('billing');
  expect(await screen.findByRole('alert')).toHaveTextContent('Results may be incomplete');
  expect(screen.getAllByRole('option')).toHaveLength(1);
  fetchMock.mockResolvedValue(response('billing restored'));
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(3));
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('opens direct task/ticket drawers and Todo detail using input-only keyboard selection', async () => {
  fetchMock.mockResolvedValue(response('billing result', 42));
  render(<GlobalSearch />);
  open();
  search('billing');
  await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(3));
  const input = screen.getByRole('combobox');
  expect(screen.getAllByRole('option')[0]).toHaveAttribute('aria-selected', 'true');
  fireEvent.keyDown(input, { key: 'ArrowDown' });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(mockNavigate).toHaveBeenCalledWith({ pathname: '/crm/dashboard', search: '?ticketId=42&ticketDrawer=1' });
  open();
  fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' });
  fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter' });
  expect(mockNavigate).toHaveBeenLastCalledWith('/crm/todos?todoId=42');
});

test('uses the existing scoped task and ticket creation intents without a nested form or preload', async () => {
  render(<GlobalSearch />);
  open();
  fireEvent.click(screen.getByRole('button', { name: /^ui\.globalSearch\.createTask/ }));
  expect(mockNavigate).toHaveBeenLastCalledWith('/crm/task-management?newTask=1&createProductId=1');
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(fetchMock).not.toHaveBeenCalled();
  open();
  fireEvent.click(screen.getByRole('button', { name: /^ui\.globalSearch\.createTicket/ }));
  expect(mockNavigate).toHaveBeenLastCalledWith('/crm/support-tickets?newTicket=1&createProductId=1');
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});

test('hides actions and navigation until authorization succeeds and offers project selection when needed', () => {
  experience.mockReturnValue({ authorizationStatus: 'loading', isRestrictedSupportUser: false });
  const view = render(<GlobalSearch />);
  open();
  expect(screen.queryByRole('button', { name: /^ui\.globalSearch\.createTask/ })).not.toBeInTheDocument();
  expect(screen.queryByText('sidebar.taskManagement')).not.toBeInTheDocument();
  search('billing');
  expect(fetchMock).not.toHaveBeenCalled();
  product.mockReturnValue({ currentProductId: null, currentAccountId: 1, setCurrentProduct: jest.fn() });
  view.rerender(<GlobalSearch />);
  fireEvent.click(screen.getByRole('button', { name: 'Choose project two' }));
  expect(product.mock.results[product.mock.results.length - 1].value.setCurrentProduct).toHaveBeenCalledWith(2);
});

test('does not overlay an existing modal and leaves native button Enter behavior alone', async () => {
  const dialog = document.createElement('div');
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  document.body.appendChild(dialog);
  render(<GlobalSearch />);
  open();
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  dialog.remove();
  open();
  const action = screen.getByRole('button', { name: /^ui\.globalSearch\.createTask/ });
  action.focus();
  await act(async () => {
    userEvent.keyboard('{enter}');
  });
  expect(mockNavigate).toHaveBeenCalledTimes(1);
});

test('shows loading and an explicit empty state while enforcing the minimum search length', async () => {
  fetchMock.mockResolvedValue({ ok: true, json: async () => [] });
  render(<GlobalSearch />);
  open();
  search('b');
  expect(fetchMock).not.toHaveBeenCalled();
  search('billing');
  expect(screen.getByRole('status')).toHaveTextContent('Searching');
  expect(await screen.findByText('ui.globalSearch.noResultsFound')).toBeInTheDocument();
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
});

test('filters result types locally and renders title markup as text', async () => {
  fetchMock.mockResolvedValue({
    ok: true,
    json: async () =>
      Array.from({ length: 3 }, (_, id) => ({ id: id + 1, title: 'Billing <img src=x onerror=alert(1)>' })),
  });
  render(<GlobalSearch />);
  open();
  search('billing');
  await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(9));
  fireEvent.click(screen.getByRole('button', { name: 'ui.globalSearch.ticket' }));
  expect(screen.getAllByRole('option')).toHaveLength(3);
  expect(fetchMock).toHaveBeenCalledTimes(3);
  expect(document.querySelector('.command-center img')).toBeNull();
  expect(document.querySelectorAll('.command-center mark')).toHaveLength(3);
});

test('a new user object with the same identity does not restart the active search', async () => {
  fetchMock.mockImplementation(() => new Promise(() => {}));
  const view = render(<GlobalSearch />);
  open();
  search('billing');
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
  auth.mockReturnValue({ user: { userId: 1, name: 'Updated name' } });
  view.rerender(<GlobalSearch />);
  expect(fetchMock).toHaveBeenCalledTimes(3);
  const signal = fetchMock.mock.calls[0][1].signal;
  view.unmount();
  expect(signal.aborted).toBe(true);
});

test('matching commands appear above results and run with Enter', async () => {
  fetchMock.mockResolvedValue({ ok: true, json: async () => [] });
  render(<GlobalSearch />);
  open();
  search('create');
  const first = await screen.findByRole('option', { name: /Create task/ });
  expect(first).toHaveAttribute('aria-selected', 'true');
  fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter' });
  expect(mockNavigate).toHaveBeenCalledWith('/crm/task-management?newTask=1&createProductId=1');
});

test('one-letter queries show commands without searching records', async () => {
  render(<GlobalSearch />);
  open();
  search('m');
  expect(await screen.findByRole('option', { name: /Schedule a meeting/ })).toBeInTheDocument();
  expect(fetchMock).not.toHaveBeenCalled();
});

test('g + letter, c and ? shortcuts work outside text fields only', async () => {
  render(<GlobalSearch />);
  fireEvent.keyDown(window, { key: 'g' });
  fireEvent.keyDown(window, { key: 'b' });
  expect(mockNavigate).toHaveBeenLastCalledWith('/crm/task-backlog');
  fireEvent.keyDown(window, { key: 'c' });
  expect(mockNavigate).toHaveBeenLastCalledWith('/crm/task-management?newTask=1&createProductId=1');
  const field = document.createElement('input');
  document.body.appendChild(field);
  mockNavigate.mockReset();
  fireEvent.keyDown(field, { key: 'c' });
  expect(mockNavigate).not.toHaveBeenCalled();
  field.remove();
  fireEvent.keyDown(window, { key: '?' });
  expect(await screen.findByRole('dialog', { name: 'Keyboard shortcuts' })).toBeInTheDocument();
  expect(screen.getByText('G B')).toBeInTheDocument();
  fireEvent.keyDown(window, { key: 'c' });
  expect(mockNavigate).not.toHaveBeenCalled(); // a dialog is open
});

test('sends the search term and a small limit to the personal todo source instead of downloading the whole list', async () => {
  fetchMock.mockResolvedValue(response('billing'));
  render(<GlobalSearch />);
  open();
  search('bill & co');
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
  const todoUrl = fetchMock.mock.calls.map(([url]) => String(url)).find(url => /\/todos\?/i.test(url));
  expect(todoUrl).toMatch(/[?&]search=bill%20%26%20co(&|$)/);
  expect(todoUrl).toMatch(/[?&]limit=6(&|$)/);
});
