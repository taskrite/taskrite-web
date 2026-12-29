import { act, renderHook } from '@testing-library/react';
import { authDelete, authFetch, authPost } from '@/lib/api/apiClient';
import { buildGroup } from '../logic/__tests__/builders';
import { readLocalPins } from '../logic/conversationPins';
import { useConversationPins } from '../useConversationPins';
import { useConversationStore } from '../useConversationStore';

const mockNotify = jest.fn();
jest.mock('@/lib/api/apiClient', () => ({ authDelete: jest.fn(), authFetch: jest.fn(), authPost: jest.fn() }));
jest.mock('@/context/NotificationContext', () => ({ useNotification: () => ({ addNotification: mockNotify }) }));
jest.mock('@/context/LanguageContext', () => ({ useI18n: () => ({ locale: 'en' }) }));

const STORAGE_KEY = 'pins-test';
const SAVED_HERE = 'Pin state was saved for this browser.';
const group = buildGroup(10, { isPinned: false, pinOrder: null });
const failed = (status: number) => ({ ok: false, status, headers: new Headers(), json: async () => ({}) });
const ok = (data: unknown) => ({ ok: true, status: 200, json: async () => data });

function setup(initial = group) {
  const view = renderHook(() => {
    const store = useConversationStore(() => undefined);
    return { ...store, ...useConversationPins(1, STORAGE_KEY, store) };
  });
  act(() => {
    view.result.current.setGroups([initial]);
    view.result.current.setSelectedGroup(initial);
  });
  const toggle = () => act(async () => view.result.current.togglePin(view.result.current.groups[0]));
  const pinned = () => ({
    inList: Boolean(view.result.current.groups[0].isPinned),
    selected: Boolean(view.result.current.selectedGroup?.isPinned),
    onDevice: readLocalPins(STORAGE_KEY).length > 0,
  });
  return { toggle, pinned };
}

beforeEach(() => {
  window.localStorage.clear();
  mockNotify.mockReset();
  [authDelete, authFetch, authPost].forEach(request => (request as jest.Mock).mockReset());
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

test('a refused pin is taken back everywhere and reported as an error', async () => {
  (authPost as jest.Mock).mockResolvedValue(failed(403));
  const { toggle, pinned } = setup();
  await toggle();
  expect(pinned()).toEqual({ inList: false, selected: false, onDevice: false });
  expect(mockNotify).toHaveBeenCalledTimes(1);
  expect(mockNotify).toHaveBeenCalledWith(expect.not.stringContaining(SAVED_HERE), 'error');
});

test('a refused unpin keeps the conversation pinned', async () => {
  (authDelete as jest.Mock).mockResolvedValue(failed(403));
  const { toggle, pinned } = setup({ ...group, isPinned: true, pinOrder: 1 });
  await toggle();
  expect(pinned()).toEqual({ inList: true, selected: true, onDevice: true });
  expect(mockNotify).toHaveBeenCalledWith(expect.any(String), 'error');
});

test.each([404, 500])('a server that cannot store pins (%s) leaves the pin on this device', async status => {
  (authPost as jest.Mock).mockResolvedValue(failed(status));
  const { toggle, pinned } = setup();
  await toggle();
  expect(pinned()).toEqual({ inList: true, selected: true, onDevice: true });
  expect(mockNotify).toHaveBeenCalledWith(SAVED_HERE, 'info');
});

test('a stored pin is not taken back when only the refresh of the list is refused', async () => {
  (authPost as jest.Mock).mockResolvedValue(ok({}));
  (authFetch as jest.Mock).mockResolvedValue(failed(403));
  const { toggle, pinned } = setup();
  await toggle();
  expect(pinned().inList).toBe(true);
});
