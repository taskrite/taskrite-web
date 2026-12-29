import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useClockworkTasks } from '../useClockworkTasks';
import { fetchTaskForTimeEntry } from '../../api/clockworkApi';
import { resetSessionScope } from '@/lib/auth/sessionScope';
jest.mock('../../api/clockworkApi', () => ({ fetchTaskForTimeEntry: jest.fn() }));
const fetchTask = fetchTaskForTimeEntry as jest.Mock;
beforeEach(() => fetchTask.mockReset());

test.each([10, 50, 100, 500])('loads only ten visible tasks from %i records with bounded concurrency', async count => {
  let active = 0,
    peak = 0;
  fetchTask.mockImplementation(async id => {
    active++;
    peak = Math.max(peak, active);
    await new Promise(resolve => setTimeout(resolve, 1));
    active--;
    return { id, title: String(id) };
  });
  const entries = Array.from({ length: count }, (_, i) => i + 1);
  const { result } = renderHook(() => useClockworkTasks(entries.slice(0, 10), 1, 'user:account'));
  await waitFor(() => expect(result.current.size).toBe(10));
  expect(fetchTask).toHaveBeenCalledTimes(10);
  expect(peak).toBeLessThanOrEqual(6);
  console.log(
    'WAVE2A_AFTER',
    JSON.stringify({
      entries: count,
      visibleEntries: 10,
      taskDetailInvocations: fetchTask.mock.calls.length,
      peakConcurrency: peak,
    }),
  );
});

test('deduplicates repeated IDs, rerenders and StrictMode effects', async () => {
  fetchTask.mockImplementation(async id => ({ id, title: 'task' }));
  const { result, rerender } = renderHook(() => useClockworkTasks([1, 1, 2], 1, 'u:a'), {
    wrapper: ({ children }) => <React.StrictMode>{children}</React.StrictMode>,
  });
  await waitFor(() => expect(result.current.size).toBe(2));
  rerender();
  expect(fetchTask).toHaveBeenCalledTimes(2);
});

test('rejects late results and masks old data on product/account/session changes', async () => {
  let finish: (task: any) => void = () => {};
  fetchTask
    .mockImplementationOnce(
      () =>
        new Promise(resolve => {
          finish = resolve;
        }),
    )
    .mockImplementation(async id => ({ id, title: 'new' }));
  const { result, rerender } = renderHook(({ product, identity }) => useClockworkTasks([1], product, identity), {
    initialProps: { product: 1, identity: 'u:a' },
  });
  rerender({ product: 2, identity: 'u:b' });
  expect(result.current.size).toBe(0);
  await waitFor(() => expect(result.current.get(1)?.title).toBe('new'));
  await act(async () => finish({ id: 1, title: 'old' }));
  expect(result.current.get(1)?.title).toBe('new');
  act(() => resetSessionScope());
  expect(result.current.size).toBe(0);
  await waitFor(() => expect(fetchTask).toHaveBeenCalledTimes(3));
});

test.each([401, 403])('does not cache %i failures as successful task data', async status => {
  fetchTask
    .mockRejectedValueOnce(Object.assign(new Error('denied'), { status }))
    .mockResolvedValue({ id: 1, title: 'allowed' });
  const { result, rerender } = renderHook(({ ids }) => useClockworkTasks(ids, 1, 'u:a'), {
    initialProps: { ids: [1] },
  });
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 5));
  });
  expect(result.current.size).toBe(0);
  rerender({ ids: [] });
  rerender({ ids: [1] });
  await waitFor(() => expect(result.current.get(1)?.title).toBe('allowed'));
  expect(fetchTask).toHaveBeenCalledTimes(2);
});

test('drops obsolete queued IDs when leaving the visible list', async () => {
  const completions: Array<() => void> = [];
  fetchTask.mockImplementation(id => new Promise(resolve => completions.push(() => resolve({ id, title: 'task' }))));
  const { rerender } = renderHook(({ ids }) => useClockworkTasks(ids, 1, 'u:a'), {
    initialProps: { ids: Array.from({ length: 500 }, (_, i) => i + 1) },
  });
  expect(fetchTask).toHaveBeenCalledTimes(6);
  rerender({ ids: [] });
  await act(async () => completions.forEach(finish => finish()));
  expect(fetchTask).toHaveBeenCalledTimes(6);
});

test.each([10, 50, 100, 500])('preserves all %i details when every record is visible', async count => {
  let active = 0,
    peak = 0;
  fetchTask.mockImplementation(async id => {
    active++;
    peak = Math.max(peak, active);
    await Promise.resolve();
    active--;
    return { id, title: 'task' };
  });
  const { result } = renderHook(() =>
    useClockworkTasks(
      Array.from({ length: count }, (_, i) => i + 1),
      1,
      'u:a',
    ),
  );
  await waitFor(() => expect(result.current.size).toBe(count));
  expect(fetchTask).toHaveBeenCalledTimes(count);
  expect(peak).toBeLessThanOrEqual(6);
});
