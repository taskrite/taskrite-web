import { act, renderHook } from '@testing-library/react';
import { useDeferredCommit } from '../useDeferredCommit';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('runs after the delay unless cancelled', () => {
  const run = jest.fn();
  const { result } = renderHook(() => useDeferredCommit(5000));
  act(() => result.current.schedule('a', run));
  act(() => {
    jest.advanceTimersByTime(4999);
  });
  expect(run).not.toHaveBeenCalled();
  act(() => {
    jest.advanceTimersByTime(1);
  });
  expect(run).toHaveBeenCalledTimes(1);
  expect(result.current.cancel('a')).toBe(false); // too late to undo
});

test('cancel prevents the action', () => {
  const run = jest.fn();
  const { result } = renderHook(() => useDeferredCommit(5000));
  act(() => result.current.schedule('a', run));
  expect(result.current.cancel('a')).toBe(true);
  act(() => {
    jest.advanceTimersByTime(10000);
  });
  expect(run).not.toHaveBeenCalled();
});

test('page hide and unmount commit pending actions instead of dropping them', () => {
  const first = jest.fn(),
    second = jest.fn();
  const { result, unmount } = renderHook(() => useDeferredCommit(5000));
  act(() => result.current.schedule('a', first));
  window.dispatchEvent(new Event('pagehide'));
  expect(first).toHaveBeenCalledTimes(1);
  act(() => result.current.schedule('b', second));
  unmount();
  expect(second).toHaveBeenCalledTimes(1);
});
