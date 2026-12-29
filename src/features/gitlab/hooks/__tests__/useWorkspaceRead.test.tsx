import { renderHook } from '@testing-library/react';
import { useWorkspaceRead } from '../useWorkspaceRead';
import { authFetch } from '@/lib/api/apiClient';
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
function response(): any {
  return { clone: () => response(), json: async () => ({ items: [] }) };
}
test('coalesces same in-flight GET only; no TTL permission cache', async () => {
  let resolve!: (r: any) => void;
  (authFetch as jest.Mock).mockReturnValueOnce(new Promise(r => (resolve = r))).mockResolvedValue(response());
  const { result } = renderHook(() => useWorkspaceRead());
  const first = result.current('/fixture/jobs', 'jobs');
  const second = result.current('/fixture/jobs', 'jobs');
  expect(authFetch).toHaveBeenCalledTimes(1);
  resolve(response());
  await Promise.all([first, second]);
  await result.current('/fixture/jobs', 'jobs');
  expect(authFetch).toHaveBeenCalledTimes(2);
});
test('changing selection aborts previous scope even if transport ignores cancellation', async () => {
  let resolve!: (r: any) => void;
  (authFetch as jest.Mock)
    .mockReset()
    .mockReturnValueOnce(new Promise(r => (resolve = r)))
    .mockResolvedValue(response());
  const { result, unmount } = renderHook(() => useWorkspaceRead());
  const old = result.current('/fixture/pipeline/1', 'jobs');
  const rejected = expect(old).rejects.toHaveProperty('name', 'AbortError');
  await result.current('/fixture/pipeline/2', 'jobs');
  resolve(response());
  await rejected;
  unmount();
});
