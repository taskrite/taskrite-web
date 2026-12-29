import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CallChatSidebar } from '../CallChatSidebar';
import { authFetch } from '@/lib/api/apiClient';

jest.mock('react-router-dom', () => {
  const { TextEncoder, TextDecoder } = jest.requireActual('util');
  Object.assign(global, { TextEncoder, TextDecoder });
  return jest.requireActual('react-router');
});
const mockHandlers = new Map<string, Function>();
const mockConnection = {
  on: jest.fn((name: string, fn: Function) => mockHandlers.set(name, fn)),
  off: jest.fn((name: string) => mockHandlers.delete(name)),
};
jest.mock('@/context/ChatHubContext', () => ({
  useChatHub: () => ({ connection: mockConnection, isConnected: true }),
}));
jest.mock('@/context/LanguageContext', () => ({ useI18n: () => ({ locale: 'en' }) }));
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
const fetchMock = authFetch as jest.Mock;
const ok = (items: unknown[]) => ({ ok: true, json: async () => ({ items }) });
beforeEach(() => {
  mockHandlers.clear();
  mockConnection.on.mockImplementation((name: string, fn: Function) => mockHandlers.set(name, fn));
  mockConnection.off.mockImplementation((name: string) => mockHandlers.delete(name));
  fetchMock
    .mockReset()
    .mockResolvedValue(
      ok([{ id: 1, groupId: 7, username: 'Ada', message: 'Current conversation', sentAt: '2026-10-27T10:00:00Z' }]),
    );
});

test('uses existing conversation endpoint, filters other groups and clears content on revoked read', async () => {
  render(
    <MemoryRouter>
      <CallChatSidebar groupId={7} />
    </MemoryRouter>,
  );
  await act(async () => {});
  expect(screen.getByText('Current conversation')).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledWith(
    expect.stringContaining('/api/chat/messages/7'),
    expect.objectContaining({ signal: expect.any(AbortSignal) }),
  );
  fetchMock.mockResolvedValueOnce(ok([{ id: 2, groupId: 99, username: 'Other', message: 'Foreign conversation' }]));
  await act(async () => {
    mockHandlers.get('ReceiveMessage')?.({ groupId: 7, message: 'Refresh' });
  });
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(screen.queryByText('Current conversation')).not.toBeInTheDocument());
  expect(screen.queryByText('Foreign conversation')).not.toBeInTheDocument();
  fetchMock.mockResolvedValueOnce({ ok: false, status: 403 });
  await act(async () => {
    mockHandlers.get('ReceiveMessage')?.({ groupId: 7, message: 'Refresh' });
  });
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  expect(screen.getByRole('textbox', { name: 'Your message' })).toBeDisabled();
});
test('one pending send uses detail conversation scope and keeps its idempotency key across an uncertain retry', async () => {
  render(
    <MemoryRouter>
      <CallChatSidebar groupId={7} />
    </MemoryRouter>,
  );
  await act(async () => {});
  let reject!: (e: Error) => void;
  fetchMock.mockImplementation((url: string, options?: RequestInit) =>
    options?.method === 'POST'
      ? new Promise((_, r) => {
          reject = r;
        })
      : Promise.resolve(ok([])),
  );
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Synthetic text' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  fireEvent.click(screen.getByRole('button', { name: 'Sending…' }));
  const first = fetchMock.mock.calls.filter(([, options]) => options?.method === 'POST');
  expect(first).toHaveLength(1);
  await act(async () => {
    reject(new Error('Synthetic disconnect'));
  });
  expect(screen.getByRole('textbox')).toHaveValue('Synthetic text');
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
  });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  const sends = fetchMock.mock.calls.filter(([, options]) => options?.method === 'POST');
  expect(sends).toHaveLength(2);
  expect(JSON.parse(sends[0][1].body)).toMatchObject({ groupId: 7, message: 'Synthetic text' });
  expect(JSON.parse(sends[0][1].body).clientMessageId).toBe(JSON.parse(sends[1][1].body).clientMessageId);
});
