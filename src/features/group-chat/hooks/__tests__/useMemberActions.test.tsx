import { act, renderHook } from '@testing-library/react';
import { authFetch, authPost } from '@/lib/api/apiClient';
import { buildGroup, buildPerson } from '../logic/__tests__/builders';
import { useConversationMembers, useMemberActions } from '../useConversationMembers';

const mockNotify = jest.fn();
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn(), authPost: jest.fn() }));
jest.mock('@/context/NotificationContext', () => ({ useNotification: () => ({ addNotification: mockNotify }) }));
jest.mock('@/context/LanguageContext', () => ({ useI18n: () => ({ locale: 'en' }) }));
jest.mock('@/context/AppDialogContext', () => ({
  useAppDialog: () => ({ guard: (run: () => Promise<void>) => run(), confirm: async () => true }),
}));

const ada = buildPerson('ada', { id: 1, userId: 1 });
const bob = buildPerson('bob', { id: 2, userId: 2 });
const group = buildGroup(10, { createdBy: 1, users: [] });
const ok = (data: unknown) => ({ ok: true, status: 200, json: async () => data });
const refused = (status: number) => ({ ok: false, status, headers: new Headers(), json: async () => ({}) });

function setup() {
  const view = renderHook(() => {
    const membership = useConversationMembers(group, 1);
    return {
      ...membership,
      ...useMemberActions({ selectedGroup: group, currentUserId: 1, dialogScope: () => '1', membership }),
    };
  });
  act(() => view.result.current.setLoaded({ groupId: 10, users: [ada, bob] }));
  const names = () => view.result.current.members.map(member => member.username);
  return { ...view, names };
}

beforeEach(() => {
  mockNotify.mockReset();
  (authFetch as jest.Mock).mockReset();
  (authPost as jest.Mock).mockReset();
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

test('a refused removal is reported and keeps the member', async () => {
  (authPost as jest.Mock).mockResolvedValue(refused(403));
  const { result, names } = setup();
  await act(async () => {
    await result.current.removeMember(2);
  });
  expect(mockNotify).toHaveBeenCalledTimes(1);
  expect(mockNotify).toHaveBeenCalledWith(expect.any(String), 'error');
  expect(authFetch).not.toHaveBeenCalled();
  expect(names()).toEqual(['ada', 'bob']);
});

test('a removal that was saved stays silent even when the list cannot be read again', async () => {
  (authPost as jest.Mock).mockResolvedValue(ok({}));
  (authFetch as jest.Mock).mockResolvedValue(refused(500));
  const { result, names } = setup();
  await act(async () => {
    await result.current.removeMember(2);
  });
  expect(mockNotify).not.toHaveBeenCalled();
  expect(names()).toEqual(['ada']);
});

test('a refused addition is reported and does not count as added', async () => {
  (authPost as jest.Mock).mockResolvedValue(refused(403));
  const { result } = setup();
  let added: boolean | undefined;
  await act(async () => {
    added = await result.current.addMember(3);
  });
  expect(added).toBe(false);
  expect(mockNotify).toHaveBeenCalledWith(expect.any(String), 'error');
});
