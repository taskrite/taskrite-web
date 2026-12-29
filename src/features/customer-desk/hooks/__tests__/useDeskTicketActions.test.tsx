import { act, renderHook } from '@testing-library/react';
import { authFetch } from '@/lib/api/apiClient';
import { useDeskNotices } from '../useDeskNotices';
import { useDeskTicketActions } from '../useDeskTicketActions';

const mockNotify = jest.fn();
jest.mock('@/context/NotificationContext', () => ({ useNotification: () => ({ addNotification: mockNotify }) }));
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));

function openTicket() {
  const scope = { key: '1', enabled: true, capture: () => () => true };
  const inbox = { view: 'open', loadSummary: jest.fn(), loadList: jest.fn(), patchItem: jest.fn() };
  const ticket = { selectedId: 5, detail: { id: 5, status: 'open' }, setDetail: jest.fn(), load: jest.fn() };
  return renderHook(() => {
    const notices = useDeskNotices(scope as never, 'en');
    const context = { productId: 1, scope: scope as never, locale: 'en', notices };
    return { notices, actions: useDeskTicketActions(context, inbox as never, ticket as never, null) };
  }).result;
}

const apiSaves = (ticket: object) =>
  (authFetch as jest.Mock).mockResolvedValue(new Response(JSON.stringify(ticket), { status: 200 }));

test('a saved reply whose email failed counts as sent and warns against sending it again', async () => {
  apiSaves({ id: 5, emailDeliveryFailed: true });
  const result = openTicket();
  let sent: boolean | undefined;
  await act(async () => {
    sent = await result.current.actions.reply('Hello', 'open', []);
  });
  expect(sent).toBe(true);
  expect(mockNotify).toHaveBeenCalledTimes(1);
  expect(mockNotify).toHaveBeenCalledWith(expect.stringContaining('Do not send the reply again'), 'warning');
  expect(result.current.notices.liveMessage).toContain('could not be sent');
});

test('a saved status change whose email failed warns', async () => {
  apiSaves({ id: 5, emailDeliveryFailed: true });
  const result = openTicket();
  await act(async () => result.current.actions.update({ status: 'resolved' }));
  expect(mockNotify).toHaveBeenCalledTimes(1);
  expect(mockNotify).toHaveBeenCalledWith(expect.stringMatching(/change was saved.*could not be sent/), 'warning');
});

test.each([{ id: 5 }, { id: 5, emailDeliveryFailed: false }])('a delivered change reports success: %j', async saved => {
  apiSaves(saved);
  const result = openTicket();
  await act(async () => void (await result.current.actions.reply('Hello', 'open', [])));
  expect(mockNotify).toHaveBeenCalledWith('Reply sent.', 'success');
});
