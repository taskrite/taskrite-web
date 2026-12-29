jest.mock('@/features/delivery-control/components/DeliveryFollowups', () => () => null);
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import GlobalTicketDetailDrawer from '../GlobalTicketDetailDrawer';
import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';

let mockLocation = { pathname: '/crm/dashboard', search: '?ticketId=1' };
let mockProductId = 10;
const mockNavigate = jest.fn();
const mockTranslate = (key: string) => key;
jest.mock('react-router-dom', () => {
  const { TextEncoder, TextDecoder } = jest.requireActual('util');
  Object.assign(global, { TextEncoder, TextDecoder });
  return {
    matchPath: jest.requireActual('react-router').matchPath,
    useLocation: () => mockLocation,
    useNavigate: () => mockNavigate,
  };
});
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { userId: 7, name: 'User' } }) }));
let mockValidationRevision = 0;
jest.mock('@/context/ProductContext', () => ({
  useProduct: () => ({ currentProductId: mockProductId, validationRevision: mockValidationRevision }),
}));
jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
jest.mock('@/context/LanguageContext', () => ({ useI18n: () => ({ dateLocale: 'en-US', t: mockTranslate }) }));
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
jest.mock('@/components/ui/GlobalObjectDrawerShell', () => ({
  __esModule: true,
  default: ({ title, actions, children }: any) => (
    <section>
      <h1>{title}</h1>
      {actions}
      {children}
    </section>
  ),
}));

const detail = (id: number) => ({ id, title: `Ticket ${id}`, status: 'open', priority: 'medium', responses: [] });
const response = (data: any) => ({ ok: true, json: async () => data });
beforeEach(() => {
  mockLocation = { pathname: '/crm/dashboard', search: '?ticketId=1' };
  mockProductId = 10;
  mockValidationRevision = 0;
  jest.resetAllMocks();
});

test('linked ticket uses its explicit product route and retains server-side authorization', async () => {
  mockLocation.search = '?ticketId=2&productId=20';
  (authFetch as jest.Mock).mockImplementation(fetchDetails);
  render(<GlobalTicketDetailDrawer />);
  await screen.findByRole('heading', { name: 'Ticket 2' });
  expect(authFetch).toHaveBeenCalledWith(API_URLS.supportTicket(20, 2));
  expect((authFetch as jest.Mock).mock.calls.some(([url]) => url === API_URLS.supportTicket(10, 2))).toBe(false);
});

test('fresh same-scope ticket validation preserves the draft and clears the previous request ownership', async () => {
  let finish!: (value: any) => void;
  (authFetch as jest.Mock).mockImplementation((url: string, options: any) =>
    options?.method === 'POST'
      ? new Promise(resolve => {
          finish = resolve;
        })
      : fetchDetails(url),
  );
  const view = render(<GlobalTicketDetailDrawer />);
  await screen.findByRole('heading', { name: 'Ticket 1' });
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Keep global ticket draft' } });
  fireEvent.click(screen.getByRole('button', { name: 'supportTickets.drawer.submitResponse' }));
  mockValidationRevision++;
  await act(async () => {
    view.rerender(<GlobalTicketDetailDrawer />);
  });
  expect(screen.getByRole('button', { name: 'supportTickets.drawer.submitResponse' })).toBeEnabled();
  await act(async () => {
    finish(response({}));
  });
  expect(screen.getByRole('textbox')).toHaveValue('Keep global ticket draft');
  expect(screen.queryByText('supportTickets.drawer.responseAdded')).not.toBeInTheDocument();
  expect((authFetch as jest.Mock).mock.calls.filter(([url]) => url === API_URLS.supportTicket(10, 1))).toHaveLength(2);
});
function selectSecond(rerender: (ui: React.ReactElement) => void) {
  mockLocation = { ...mockLocation, search: '?ticketId=2' };
  mockProductId = 20;
  rerender(<GlobalTicketDetailDrawer />);
}
function fetchDetails(url: string) {
  if (url === API_URLS.supportTicket(10, 1)) return Promise.resolve(response(detail(1)));
  if (url === API_URLS.supportTicket(20, 2)) return Promise.resolve(response(detail(2)));
  return Promise.resolve(response([]));
}

test.each(['/crm/support-tickets', '/crm/support-tickets/12'])(
  'the global drawer stays closed on the support workspace: %s',
  pathname => {
    mockLocation = { pathname, search: '?ticketId=1' };
    (authFetch as jest.Mock).mockImplementation(fetchDetails);
    const { container } = render(<GlobalTicketDetailDrawer />);
    expect(container).toBeEmptyDOMElement();
    expect(authFetch).not.toHaveBeenCalled();
  },
);

test('late detail from the old product cannot replace the selected ticket', async () => {
  let finish!: (value: any) => void;
  (authFetch as jest.Mock).mockImplementation((url: string) =>
    url === API_URLS.supportTicket(10, 1)
      ? new Promise(resolve => {
          finish = resolve;
        })
      : fetchDetails(url),
  );
  const { rerender } = render(<GlobalTicketDetailDrawer />);
  expect(screen.getByRole('button', { name: 'supportTickets.drawer.openFullPage' })).toBeDisabled();
  selectSecond(rerender);
  await screen.findByRole('heading', { name: 'Ticket 2' });
  await act(async () => {
    finish(response(detail(1)));
  });
  expect(screen.getByRole('heading', { name: 'Ticket 2' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'supportTickets.drawer.openFullPage' }));
  expect(mockNavigate).toHaveBeenCalledWith('/crm/support-tickets?ticketId=2');
});

test('old response completion preserves the new ticket draft without refreshing the old ticket', async () => {
  let finish!: (value: any) => void;
  (authFetch as jest.Mock).mockImplementation((url: string, options: any) =>
    options?.method === 'POST'
      ? new Promise(resolve => {
          finish = resolve;
        })
      : fetchDetails(url),
  );
  const { rerender } = render(<GlobalTicketDetailDrawer />);
  await screen.findByRole('heading', { name: 'Ticket 1' });
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Old ticket response' } });
  fireEvent.click(screen.getByRole('button', { name: 'supportTickets.drawer.submitResponse' }));
  selectSecond(rerender);
  await screen.findByRole('heading', { name: 'Ticket 2' });
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'New ticket draft' } });
  await act(async () => {
    finish(response({}));
  });
  expect(screen.getByRole('textbox')).toHaveValue('New ticket draft');
  expect(screen.queryByText('Old ticket response')).not.toBeInTheDocument();
  expect(
    (authFetch as jest.Mock).mock.calls.filter(
      ([url, options]) => url === API_URLS.supportTicket(10, 1) && !options?.method,
    ),
  ).toHaveLength(1);
});

test('old status completion cannot change the new ticket status or draft', async () => {
  let finish!: (value: any) => void;
  (authFetch as jest.Mock).mockImplementation((url: string, options: any) =>
    options?.method === 'PUT'
      ? new Promise(resolve => {
          finish = resolve;
        })
      : fetchDetails(url),
  );
  const { rerender } = render(<GlobalTicketDetailDrawer />);
  await screen.findByRole('heading', { name: 'Ticket 1' });
  fireEvent.click(screen.getByRole('button', { name: 'supportTickets.drawer.status.resolved' }));
  selectSecond(rerender);
  await screen.findByRole('heading', { name: 'Ticket 2' });
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Keep draft' } });
  await act(async () => {
    finish(response({}));
  });
  expect(screen.getByRole('button', { name: 'supportTickets.drawer.status.open' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'supportTickets.drawer.status.resolved' })).toBeEnabled();
  expect(screen.queryByText('supportTickets.drawer.statusUpdated')).not.toBeInTheDocument();
  expect(screen.getByRole('textbox')).toHaveValue('Keep draft');
});
