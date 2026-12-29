import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import CustomerTicketPortal from '../CustomerTicketPortal';
import { mergeConversation } from '../../utils/portalTickets';
import * as portalApi from '../../api/customerPortal';
import * as download from '@/lib/files/saveBlob';
import type { CustomerPortalTicket, CustomerTicketPortalSession } from '../../types';

let mockAccessKey = 'portal-key';
jest.mock('react-router-dom', () => ({ useParams: () => ({ accessKey: mockAccessKey }) }));
jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
jest.mock('@/context/LanguageContext', () => ({ useI18n: () => ({ locale: 'en', setLocale: jest.fn() }) }));
jest.mock('@/i18n', () => ({
  ...jest.requireActual('@/i18n'),
  translate: (_: string, key: string, params?: Record<string, string>) => (params?.id ? `${key}:${params.id}` : key),
}));
jest.mock('@/components/layout/EnterpriseShell', () => ({
  EnterpriseStatusBadge: ({ children }: React.PropsWithChildren) => <span>{children}</span>,
  EnterpriseModal: () => null,
}));
jest.mock('../../api/customerPortal', () => ({
  ...jest.requireActual('../../api/customerPortal'),
  fetchCustomerPortalSession: jest.fn(),
  fetchCustomerPortalTicket: jest.fn(),
  sendCustomerPortalMessage: jest.fn(),
  fetchPortalAttachmentPolicy: jest.fn(),
  downloadPortalAttachment: jest.fn(),
}));
jest.mock('@/lib/files/saveBlob', () => ({ saveBlob: jest.fn() }));

const api = { ...portalApi, ...download };

const sessionMock = api.fetchCustomerPortalSession as jest.Mock;
const sendMock = api.sendCustomerPortalMessage as jest.Mock;
const downloadMock = api.downloadPortalAttachment as jest.Mock;

const session: CustomerTicketPortalSession = {
  customer: { companyName: 'Acme', contactName: 'Jane', contactEmail: 'jane@example.invalid' },
  tickets: [
    {
      key: '7KQ2M9XD',
      reference: 'CT-7KQ2-M9XD',
      subject: 'Invoice mismatch',
      description: 'Body',
      status: 'waiting-on-customer',
      priority: 'medium',
      createdAt: '2026-11-20T10:00:00Z',
      lastMessageAt: '2026-11-20T11:00:00Z',
      messageCount: 2,
      messages: [
        {
          key: '1',
          senderType: 'customer',
          senderName: 'Jane',
          messageBody: 'Hello team',
          createdAt: '2026-11-20T10:00:00Z',
        },
        {
          key: '2',
          senderType: 'operations',
          senderName: 'Ada',
          messageBody: 'Can you share the invoice?',
          createdAt: '2026-11-20T11:00:00Z',
          attachments: [
            {
              key: 'ABCDEFGHJKMNPQRSTVWXYZ01',
              name: 'form.pdf',
              mimeType: 'application/pdf',
              size: 4096,
              uploadedByType: 'operations',
              createdAt: '2026-11-20T11:00:00Z',
            },
          ],
        },
      ],
    },
  ],
};

beforeEach(() => {
  mockAccessKey = 'portal-key';
  (api.fetchPortalAttachmentPolicy as jest.Mock).mockResolvedValue({
    maxFileBytes: 1048576,
    maxFilesPerMessage: 5,
    allowedExtensions: ['.pdf'],
  });
  window.HTMLElement.prototype.scrollIntoView = jest.fn();
});

test('shows the opaque reference and addresses replies by ticket key, never by a numeric id', async () => {
  sessionMock.mockResolvedValue(session);
  sendMock.mockResolvedValue({
    ...session.tickets[0],
    messages: [
      ...session.tickets[0].messages,
      {
        key: '3',
        senderType: 'customer',
        senderName: 'Jane',
        messageBody: 'Attached',
        createdAt: '2026-11-20T12:00:00Z',
      },
    ],
  });
  render(<CustomerTicketPortal />);
  await act(async () => {});
  expect(screen.getAllByText(/CT-7KQ2-M9XD/).length).toBeGreaterThan(0);
  expect(screen.queryByText(/#\d+/)).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('customerPortal.replyLabel'), { target: { value: 'Attached' } });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: /customerPortal.send$/ }));
  });
  expect(sendMock).toHaveBeenCalledWith('portal-key', '7KQ2M9XD', { messageBody: 'Attached', attachmentKeys: [] });
  expect(screen.getByText('Attached')).toBeInTheDocument();
});

test('shared files download through the portal key, never a numeric id', async () => {
  sessionMock.mockResolvedValue(session);
  downloadMock.mockResolvedValue(new Blob(['%PDF']));
  render(<CustomerTicketPortal />);
  await act(async () => {});
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: /form\.pdf/ }));
  });
  expect(downloadMock).toHaveBeenCalledWith('portal-key', 'ABCDEFGHJKMNPQRSTVWXYZ01');
  expect(api.saveBlob).toHaveBeenCalledWith(expect.any(Blob), 'form.pdf');
});

test('switching portal links in the same tab drops the late response of the previous link and draft (A/B/A)', async () => {
  let resolveA!: (value: CustomerTicketPortalSession) => void;
  const sessionB: CustomerTicketPortalSession = {
    customer: { companyName: 'Beta', contactName: 'Bo', contactEmail: 'bo@example.invalid' },
    tickets: [
      {
        ...session.tickets[0],
        key: 'B0000001',
        reference: 'CT-BBBB-0001',
        subject: 'Beta question',
        messageCount: 0,
        messages: [],
      },
    ],
  };
  sessionMock.mockImplementation((key: string) =>
    key === 'key-a'
      ? new Promise(resolve => {
          resolveA = resolve;
        })
      : Promise.resolve(sessionB),
  );
  mockAccessKey = 'key-a';
  const view = render(<CustomerTicketPortal />);
  await act(async () => {});
  mockAccessKey = 'key-b';
  view.rerender(<CustomerTicketPortal />);
  await act(async () => {});
  expect(screen.getAllByText('Beta question').length).toBeGreaterThan(0);
  fireEvent.change(screen.getByLabelText('customerPortal.replyLabel'), { target: { value: 'Draft for Beta' } });
  // The first link answers late: it must not replace the second link's view.
  await act(async () => {
    resolveA(session);
  });
  expect(screen.queryByText('Invoice mismatch')).not.toBeInTheDocument();
  expect(screen.getAllByText('Beta question').length).toBeGreaterThan(0);
  // Back to the first link: a fresh view, without the other link's draft.
  sessionMock.mockResolvedValue(session);
  mockAccessKey = 'key-a';
  view.rerender(<CustomerTicketPortal />);
  await act(async () => {});
  expect(screen.queryByText('Beta question')).not.toBeInTheDocument();
  expect(screen.getByLabelText('customerPortal.replyLabel')).toHaveValue('');
});

test('a ticket opened with only its latest messages loads the full conversation by ticket key', async () => {
  const windowed: CustomerTicketPortalSession = {
    ...session,
    tickets: [
      {
        ...session.tickets[0],
        messageCount: 3,
        messages: [
          {
            key: '3',
            senderType: 'operations',
            senderName: 'Ada',
            messageBody: 'Latest only',
            createdAt: '2026-11-20T12:00:00Z',
          },
        ],
      },
    ],
  };
  sessionMock.mockResolvedValue(windowed);
  (api.fetchCustomerPortalTicket as jest.Mock).mockResolvedValue({
    ...windowed.tickets[0],
    messages: [
      {
        key: '1',
        senderType: 'customer',
        senderName: 'Jane',
        messageBody: 'First message',
        createdAt: '2026-11-20T10:00:00Z',
      },
      {
        key: '2',
        senderType: 'operations',
        senderName: 'Ada',
        messageBody: 'Second message',
        createdAt: '2026-11-20T11:00:00Z',
      },
      {
        key: '3',
        senderType: 'operations',
        senderName: 'Ada',
        messageBody: 'Latest only',
        createdAt: '2026-11-20T12:00:00Z',
      },
    ],
  });
  render(<CustomerTicketPortal />);
  await act(async () => {});
  await act(async () => {});
  expect(api.fetchCustomerPortalTicket).toHaveBeenCalledWith('portal-key', '7KQ2M9XD', expect.any(AbortSignal));
  expect(screen.getByText('First message')).toBeInTheDocument();
});

test('a refresh carrying only the latest window keeps an already loaded full conversation', () => {
  const full: CustomerPortalTicket = {
    ...session.tickets[0],
    messageCount: 3,
    messages: [
      { key: '1', senderType: 'customer', senderName: 'Jane', messageBody: 'one', createdAt: '2026-11-20T10:00:00Z' },
      { key: '2', senderType: 'operations', senderName: 'Ada', messageBody: 'two', createdAt: '2026-11-20T11:00:00Z' },
      { key: '3', senderType: 'customer', senderName: 'Jane', messageBody: 'three', createdAt: '2026-11-20T12:00:00Z' },
    ],
  };
  const refreshed: CustomerPortalTicket = {
    ...full,
    messageCount: 4,
    messages: [
      { key: '3', senderType: 'customer', senderName: 'Jane', messageBody: 'three', createdAt: '2026-11-20T12:00:00Z' },
      { key: '4', senderType: 'operations', senderName: 'Ada', messageBody: 'four', createdAt: '2026-11-20T13:00:00Z' },
    ],
  };
  expect(mergeConversation(full, refreshed).messages.map(m => m.key)).toEqual(['1', '2', '3', '4']);
  expect(mergeConversation(undefined, refreshed)).toBe(refreshed);
});
