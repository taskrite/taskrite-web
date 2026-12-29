import { act, renderHook, waitFor } from '@testing-library/react';
import { useProductColumns } from '../useProductColumns';
import { authFetch } from '@/lib/api/apiClient';
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
const fetchMock = authFetch as jest.Mock;
const response = (items: unknown[]) => ({ ok: true, json: async () => items });
beforeEach(() => fetchMock.mockReset());
it.each([{ items: [] }, { items: [{ Id: 1, ProductId: 10, ColumnName: 'todo', ColumnOrder: 0 }] }])(
  'distinguishes successful empty and loaded columns',
  async ({ items }) => {
    fetchMock.mockResolvedValue(response(items));
    const { result } = renderHook(() => useProductColumns(10));
    await waitFor(() => expect(result.current.columnLoadState).toBe('ready'));
    expect(result.current.columns).toHaveLength(items.length);
  },
);
it.each([
  [503, 'server'],
  [401, 'unauthorized'],
  [403, 'forbidden'],
])('preserves explicit HTTP failure %s without automatically retrying', async (status, state) => {
  fetchMock.mockResolvedValue({ ok: false, status });
  const { result } = renderHook(() => useProductColumns(10));
  await waitFor(() => expect(result.current.columnLoadState).toBe(state));
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
it('recovers network failure and locks simultaneous retries', async () => {
  fetchMock.mockRejectedValueOnce(new Error('offline'));
  let finish!: (value: any) => void;
  fetchMock.mockImplementationOnce(
    () =>
      new Promise(resolve => {
        finish = resolve;
      }),
  );
  const { result } = renderHook(() => useProductColumns(10));
  await waitFor(() => expect(result.current.columnLoadState).toBe('network'));
  act(() => {
    result.current.retryColumns();
    result.current.retryColumns();
  });
  expect(result.current.columnLoadState).toBe('retrying');
  expect(fetchMock).toHaveBeenCalledTimes(2);
  await act(async () => finish(response([])));
  expect(result.current.columnLoadState).toBe('ready');
});
it('keeps a failed retry actionable', async () => {
  fetchMock.mockResolvedValue({ ok: false, status: 503 });
  const { result } = renderHook(() => useProductColumns(10));
  await waitFor(() => expect(result.current.columnLoadState).toBe('server'));
  act(() => result.current.retryColumns());
  await waitFor(() => expect(result.current.columnLoadState).toBe('server'));
  expect(fetchMock).toHaveBeenCalledTimes(2);
});
it('rejects late results after rapid scope changes, including returning to the original product', async () => {
  const resolvers: Array<(value: any) => void> = [];
  fetchMock.mockImplementation(() => new Promise(resolve => resolvers.push(resolve)));
  const { result, rerender } = renderHook(({ id }) => useProductColumns(id), { initialProps: { id: 10 } });
  rerender({ id: 20 });
  rerender({ id: 10 });
  await act(async () => resolvers[2](response([{ id: 3, productId: 10, columnOrder: 0 }])));
  await act(async () => {
    resolvers[0](response([{ id: 1 }]));
    resolvers[1](response([{ id: 2 }]));
  });
  expect(result.current.columns[0].id).toBe(3);
});
