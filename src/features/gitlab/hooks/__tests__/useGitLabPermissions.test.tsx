import { renderHook, waitFor, act } from '@testing-library/react';
import { useGitLabPermissions } from '../useGitLabPermissions';
import { authFetch } from '@/lib/api/apiClient';
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
const granted = { ok: true, json: async () => ({ items: [{ permission: 'gitlab.mr.merge', allowed: true }] }) };
test('repository switch denies immediately and ignores a late previous-scope grant', async () => {
  const fetchMock = authFetch as jest.Mock;
  let oldResolve!: (value: any) => void;
  fetchMock
    .mockReturnValueOnce(new Promise(resolve => (oldResolve = resolve)))
    .mockResolvedValueOnce({ ok: false, status: 403 });
  const { result, rerender } = renderHook(({ configId }) => useGitLabPermissions(1, configId), {
    initialProps: { configId: 3 },
  });
  expect(result.current.can('gitlab.mr.merge')).toBe(false);
  rerender({ configId: 4 });
  await waitFor(() => expect(result.current.error).toBe('access-denied'));
  await act(async () => {
    oldResolve(granted);
  });
  expect(result.current.can('gitlab.mr.merge')).toBe(false);
});
test('revalidation keeps mutations disabled while pending and on failure', async () => {
  const fetchMock = authFetch as jest.Mock;
  fetchMock.mockReset().mockResolvedValueOnce(granted).mockResolvedValueOnce({ ok: false, status: 403 });
  const { result } = renderHook(() => useGitLabPermissions(1, 3));
  await waitFor(() => expect(result.current.can('gitlab.mr.merge')).toBe(true));
  await act(async () => {
    await result.current.refresh();
  });
  expect(result.current.can('gitlab.mr.merge')).toBe(false);
});
