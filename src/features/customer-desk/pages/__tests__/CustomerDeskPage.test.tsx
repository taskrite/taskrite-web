import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CustomerDeskPage from '../CustomerDeskPage';
import { useAuth } from '@/context/AuthContext';
import { useProduct } from '@/context/ProductContext';
import * as api from '../../api/customerTicketing';
import { fetchProductTeamResponse } from '@/features/product-management';
import type { CustomerDeskTicketDetail, CustomerDeskTicketListItem, CustomerDeskTicketPage } from '../../types';

jest.mock('react-router-dom', () => {
  const { TextEncoder, TextDecoder } = jest.requireActual('util');
  Object.assign(global, { TextEncoder, TextDecoder });
  return jest.requireActual('react-router');
});
jest.mock('@/context/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('@/context/ProductContext', () => ({ useProduct: jest.fn() }));
jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
jest.mock('@/context/LanguageContext', () => ({ useI18n: () => ({ locale: 'en' }) }));
const mockNotify = jest.fn();
jest.mock('@/context/NotificationContext', () => ({ useNotification: () => ({ addNotification: mockNotify }) }));
jest.mock('@/i18n', () => ({ ...jest.requireActual('@/i18n'), translate: (_: string, key: string) => key }));
jest.mock('@/features/product-management', () => ({ fetchProductTeamResponse: jest.fn() }));
jest.mock('@/components/layout/EnterpriseShell', () => ({
  PageHeader: ({ actions }: { actions: React.ReactNode }) => <>{actions}</>,
  PageTabs: () => null,
  EnterpriseStatusBadge: ({ children }: React.PropsWithChildren) => <span>{children}</span>,
  EnterpriseModal: () => null,
}));
jest.mock('../../api/customerTicketing', () => ({
  ...jest.requireActual('../../api/customerTicketing'),
  fetchCustomerDeskSummary: jest.fn(),
  fetchCustomerDeskTickets: jest.fn(),
  fetchCustomerDeskTicket: jest.fn(),
  fetchCustomerDeskTicketByKey: jest.fn(),
  fetchDeskAttachmentPolicy: jest.fn(),
  uploadDeskAttachment: jest.fn(),
  deleteDeskAttachment: jest.fn(),
  markCustomerTicketRead: jest.fn(),
  sendOperationsCustomerTicketMessage: jest.fn(),
}));

const auth = useAuth as jest.Mock;
const product = useProduct as jest.Mock;
const listMock = api.fetchCustomerDeskTickets as jest.Mock;
const detailMock = api.fetchCustomerDeskTicket as jest.Mock;
const readMock = api.markCustomerTicketRead as jest.Mock;
const summaryMock = api.fetchCustomerDeskSummary as jest.Mock;
const replyMock = api.sendOperationsCustomerTicketMessage as jest.Mock;
const byKeyMock = api.fetchCustomerDeskTicketByKey as jest.Mock;
const policyMock = api.fetchDeskAttachmentPolicy as jest.Mock;
const uploadMock = api.uploadDeskAttachment as jest.Mock;

function item(
  id: number,
  subject: string,
  patch: Partial<CustomerDeskTicketListItem> = {},
): CustomerDeskTicketListItem {
  return {
    id,
    customerId: 1,
    companyName: 'Acme',
    contactName: 'Jane',
    subject,
    preview: 'Preview text',
    status: 'open',
    priority: 'high',
    assignedUserId: null,
    createdAt: '2026-11-20T10:00:00Z',
    lastMessageAt: '2026-11-20T10:00:00Z',
    lastSenderType: 'customer',
    unreadForOperationsCount: 0,
    messageCount: 1,
    ...patch,
  };
}
function page(items: CustomerDeskTicketListItem[]): CustomerDeskTicketPage {
  return { items, total: items.length, page: 1, pageSize: 50 };
}
function detail(id: number, subject: string, patch: Partial<CustomerDeskTicketDetail> = {}): CustomerDeskTicketDetail {
  return {
    id,
    customerId: 1,
    subject,
    description: 'Body',
    status: 'open',
    priority: 'high',
    assignedUserId: null,
    createdAt: '2026-11-20T10:00:00Z',
    unreadForOperationsCount: 0,
    unreadForCustomerCount: 0,
    customer: {
      id: 1,
      productId: 1,
      companyName: 'Acme',
      contactName: 'Jane',
      contactEmail: 'jane@example.invalid',
      isActive: true,
      openTicketCount: 1,
      totalTicketCount: 1,
      createdAt: '2026-11-01T00:00:00Z',
    },
    messages: [
      {
        id: 11,
        ticketId: id,
        senderType: 'customer',
        senderName: 'Jane',
        messageBody: 'Hello team',
        isInternal: false,
        createdAt: '2026-11-20T10:00:00Z',
      },
    ],
    ...patch,
  };
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(yes => {
    resolve = yes;
  });
  return { promise, resolve };
}
const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/crm/customer-ticket-reporting']}>
      <CustomerDeskPage />
    </MemoryRouter>,
  );

beforeEach(() => {
  auth.mockReturnValue({ user: { userId: 7 } });
  product.mockReturnValue({ currentProductId: 1, currentProduct: 'Workspace', currentAccountId: 1 });
  summaryMock.mockResolvedValue({
    open: 1,
    all: 1,
    mine: 0,
    unassigned: 1,
    needsReply: 1,
    waitingOnCustomer: 0,
    resolved: 0,
    unread: 1,
    criticalOpen: 0,
    customers: 1,
    activeCustomers: 1,
  });
  mockNotify.mockClear();
  policyMock.mockResolvedValue({
    maxFileBytes: 10 * 1048576,
    remainingStorageBytes: null,
    maxFilesPerMessage: 5,
    allowedExtensions: ['.pdf', '.png'],
  });
  (api.deleteDeskAttachment as jest.Mock).mockResolvedValue(undefined);
  (fetchProductTeamResponse as jest.Mock).mockResolvedValue({
    ok: true,
    json: () => Promise.resolve({ members: [{ userId: 7, name: 'Ada Agent' }] }),
  });
  window.HTMLElement.prototype.scrollIntoView = jest.fn();
});

test('loads the open queue, opens a ticket and marks it read', async () => {
  listMock.mockResolvedValue(
    page([item(5, 'Invoice mismatch', { unreadForOperationsCount: 2, reference: 'CT-7KQ2-M9XD' })]),
  );
  detailMock.mockResolvedValue(detail(5, 'Invoice mismatch', { unreadForOperationsCount: 2 }));
  readMock.mockResolvedValue(detail(5, 'Invoice mismatch'));
  renderPage();
  await act(async () => {});
  expect(listMock.mock.calls[0][1]).toMatchObject({ view: 'open', page: 1 });
  expect(screen.getByText('CT-7KQ2-M9XD')).toBeInTheDocument();
  expect(screen.queryByText('#5')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('option', { name: /Invoice mismatch/ }));
  await act(async () => {});
  expect(detailMock).toHaveBeenCalledWith(1, 5, expect.anything());
  expect(readMock).toHaveBeenCalledWith(1, 5);
  expect(screen.getByText('Hello team')).toBeInTheDocument();
});

test('a product switch discards the previous queue and ignores its late response', async () => {
  const stale = deferred<CustomerDeskTicketPage>();
  listMock.mockReturnValueOnce(stale.promise).mockResolvedValueOnce(page([item(9, 'Current product ticket')]));
  const view = renderPage();
  product.mockReturnValue({ currentProductId: 2, currentProduct: 'Next', currentAccountId: 1 });
  view.rerender(
    <MemoryRouter initialEntries={['/crm/customer-ticket-reporting']}>
      <CustomerDeskPage />
    </MemoryRouter>,
  );
  await act(async () => {
    stale.resolve(page([item(3, 'Stale ticket')]));
  });
  expect(screen.queryByText('Stale ticket')).not.toBeInTheDocument();
  expect(screen.getByRole('option', { name: /Current product ticket/ })).toBeInTheDocument();
});

test('replying sends the chosen status and refreshes the conversation', async () => {
  listMock.mockResolvedValue(page([item(5, 'Invoice mismatch')]));
  detailMock.mockResolvedValue(detail(5, 'Invoice mismatch'));
  replyMock.mockResolvedValue({});
  renderPage();
  await act(async () => {});
  fireEvent.click(screen.getByRole('option', { name: /Invoice mismatch/ }));
  await act(async () => {});
  fireEvent.change(screen.getByRole('textbox', { name: 'customerDesk.replyTab' }), {
    target: { value: 'We are on it' },
  });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: /customerDesk.send$/ }));
  });
  expect(replyMock).toHaveBeenCalledWith(1, 5, {
    messageBody: 'We are on it',
    status: 'waiting-on-customer',
    attachmentKeys: [],
  });
  expect(mockNotify).toHaveBeenCalledWith('customerDesk.replySent', 'success');
});

test('a shareable ?ticket= link is resolved by reference code, not by database id', async () => {
  listMock.mockResolvedValue(page([]));
  byKeyMock.mockResolvedValue(detail(5, 'Invoice mismatch', { reference: 'CT-7KQ2-M9XD' }));
  detailMock.mockResolvedValue(detail(5, 'Invoice mismatch', { reference: 'CT-7KQ2-M9XD' }));
  render(
    <MemoryRouter initialEntries={['/crm/customer-ticket-reporting?ticket=CT-7KQ2-M9XD']}>
      <CustomerDeskPage />
    </MemoryRouter>,
  );
  await act(async () => {});
  await act(async () => {});
  expect(byKeyMock).toHaveBeenCalledWith(1, '7KQ2M9XD');
  expect(detailMock).toHaveBeenCalledWith(1, 5, expect.anything());
  expect(listMock.mock.calls[0][1]).toMatchObject({ view: 'all' });
  expect(screen.getByText('Hello team')).toBeInTheDocument();
});

test('files are uploaded on pick, limited by the plan policy, and sent with the reply', async () => {
  listMock.mockResolvedValue(page([item(5, 'Invoice mismatch')]));
  detailMock.mockResolvedValue(detail(5, 'Invoice mismatch'));
  replyMock.mockResolvedValue({});
  uploadMock.mockResolvedValue({
    key: 'ABCDEFGHJKMNPQRSTVWXYZ01',
    name: 'invoice.pdf',
    mimeType: 'application/pdf',
    size: 2048,
    uploadedByType: 'operations',
    createdAt: '2026-11-20T10:00:00Z',
  });
  const { container } = renderPage();
  await act(async () => {});
  fireEvent.click(screen.getByRole('option', { name: /Invoice mismatch/ }));
  await act(async () => {});
  const input = container.querySelector('input[type="file"]') as HTMLInputElement;
  const tooBig = new File(['x'], 'huge.pdf', { type: 'application/pdf' });
  Object.defineProperty(tooBig, 'size', { value: 50 * 1048576 });
  const pdf = new File(['%PDF-1.4'], 'invoice.pdf', { type: 'application/pdf' });
  await act(async () => {
    fireEvent.change(input, { target: { files: [tooBig, pdf] } });
  });
  expect(uploadMock).toHaveBeenCalledTimes(1);
  expect(uploadMock).toHaveBeenCalledWith(1, 5, pdf);
  expect(screen.getByText('huge.pdf')).toBeInTheDocument();
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: /customerDesk.send$/ }));
  });
  expect(replyMock).toHaveBeenCalledWith(1, 5, {
    messageBody: '',
    status: 'waiting-on-customer',
    attachmentKeys: ['ABCDEFGHJKMNPQRSTVWXYZ01'],
  });
});
