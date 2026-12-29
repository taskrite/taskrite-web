import { act, renderHook } from '@testing-library/react';
import { authPost } from '@/lib/api/apiClient';
import { useDirectChat } from '../useDirectChat';

const mockAddNotification = jest.fn();
jest.mock('@/lib/api/apiClient', () => ({ authPost: jest.fn() }));
jest.mock('@/context/NotificationContext', () => ({
  useNotification: () => ({ addNotification: mockAddNotification }),
}));
jest.mock('@/context/LanguageContext', () => ({ useI18n: () => ({ locale: 'en' }) }));

const answer = (status: number, body: unknown) =>
  (authPost as jest.Mock).mockResolvedValue(new Response(JSON.stringify(body), { status }));

async function startChat() {
  const store = { groups: [], setGroups: jest.fn(), selectConversation: jest.fn() };
  const { result } = renderHook(() => useDirectChat({ productId: 1, username: 'ada', store, onStart: jest.fn() }));
  await act(() => result.current({ username: 'grace' }));
  return store;
}

test('a refused direct chat is reported and opens nothing', async () => {
  answer(403, { message: 'Forbidden' });
  const store = await startChat();
  expect(mockAddNotification).toHaveBeenCalledWith(expect.any(String), 'error');
  expect(store.setGroups).not.toHaveBeenCalled();
  expect(store.selectConversation).not.toHaveBeenCalled();
});

test('a new direct chat is listed and opened', async () => {
  answer(200, { id: 5 });
  const store = await startChat();
  expect(store.selectConversation).toHaveBeenCalledWith({ id: 5 });
  expect(mockAddNotification).not.toHaveBeenCalled();
});
