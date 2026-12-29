import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import ProductAuditLogTab from '../ProductAuditLogTab';
import {
  fetchDepartmentAuditLogsResponse,
  fetchProductAuditLogDetailResponse,
  fetchProductAuditLogsResponse,
} from '../../api/productManagementApi';

jest.mock('@/components/feedback/AuthorizationBoundary', () => ({ useAuthorizationScope: () => 'fixture' }));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({}) }));
jest.mock('@/context/ProductContext', () => ({ useProduct: () => ({}) }));
jest.mock('../../api/productManagementApi', () => ({
  fetchProductAuditLogsResponse: jest.fn(),
  fetchProductAuditLogDetailResponse: jest.fn(),
  fetchDepartmentAuditLogsResponse: jest.fn(),
}));
jest.mock('react-router-dom', () => {
  const { TextEncoder, TextDecoder } = jest.requireActual('util');
  Object.assign(global, { TextEncoder, TextDecoder });
  return jest.requireActual('react-router');
});

test.each([
  ['product', 'en', 'light', 'Start date', 'End date', 'Open start date calendar', fetchProductAuditLogsResponse],
  [
    'department',
    'tr',
    'dark',
    'Başlangıç tarihi',
    'Bitiş tarihi',
    'Başlangıç tarihi takvimini aç',
    fetchDepartmentAuditLogsResponse,
  ],
] as const)(
  'keeps %s date-only filters and prevents an inverted range',
  async (scopeType, locale, theme, fromLabel, toLabel, calendarLabel, fetch) => {
    const read = fetch as jest.Mock;
    read.mockClear().mockResolvedValue(response({ items: [], totalCount: 0 }));
    render(<ProductAuditLogTab productId={7} departmentId={3} scopeType={scopeType} theme={theme} locale={locale} />);
    const from = screen.getByRole('textbox', { name: fromLabel });
    const to = screen.getByRole('textbox', { name: toLabel });
    expect(screen.getByRole('button', { name: calendarLabel })).toBeInTheDocument();
    const query = () => read.mock.calls[read.mock.calls.length - 1].at(-1);

    fireEvent.change(from, { target: { value: '20.11.2026' } });
    await waitFor(() => expect(query()).toMatchObject({ dateFrom: '2026-11-20', dateTo: undefined }));
    const calls = read.mock.calls.length;
    fireEvent.change(to, { target: { value: '19.11.2026' } });
    expect(to).toHaveAttribute('aria-invalid', 'true');
    expect(read).toHaveBeenCalledTimes(calls);
    fireEvent.change(to, { target: { value: '23.11.2026' } });
    await waitFor(() => expect(query()).toMatchObject({ dateFrom: '2026-11-20', dateTo: '2026-11-23' }));
    expect(to).not.toHaveAttribute('aria-invalid');
    fireEvent.change(from, { target: { value: '' } });
    await waitFor(() => expect(query()).toMatchObject({ dateFrom: undefined, dateTo: '2026-11-23' }));
    fireEvent.click(
      screen.getAllByRole('button', { name: locale === 'tr' ? /^Filtreleri temizle$/i : /^Clear filters$/i })[0],
    );
    await waitFor(() => expect(query()).toMatchObject({ dateFrom: undefined, dateTo: undefined }));
  },
);

const event = {
  id: 1,
  action: 'ProductUpdated',
  entityType: 'Product',
  actorUserId: 1,
  actorDisplayName: 'Fixture actor',
  description: 'Fixture audit event',
  changedFieldCount: 0,
  createdAt: '2026-11-20T00:00:00Z',
  severity: 'Info',
  isSuccess: true,
};
const response = (data: unknown) => ({ ok: true, json: async () => data }) as Response;

test('Escape closes the loading audit drawer and rejects its late response', async () => {
  (fetchProductAuditLogsResponse as jest.Mock).mockResolvedValue(response({ items: [event], totalCount: 1 }));
  let resolve!: (value: Response) => void;
  (fetchProductAuditLogDetailResponse as jest.Mock).mockReturnValue(
    new Promise<Response>(done => {
      resolve = done;
    }),
  );

  render(<ProductAuditLogTab productId={7} theme="light" locale="en" />);
  const open = await screen.findByRole('button', { name: /Fixture audit event/ });
  open.focus();
  fireEvent.click(open);
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  fireEvent.keyDown(document, { key: 'Escape' });
  await act(async () => {
    resolve(response({ ...event, changedFields: [] }));
  });
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(open).toHaveFocus();
});
