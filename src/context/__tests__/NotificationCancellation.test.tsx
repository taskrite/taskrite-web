import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { NotificationProvider, useNotification } from '../NotificationContext';
import { getApiErrorMessage } from '@/lib/api/apiErrors';
test('cancelled API request creates no notification or dismissal timer', () => {
  jest.useFakeTimers();
  const { result, unmount } = renderHook(() => useNotification(), {
    wrapper: ({ children }: { children: React.ReactNode }) => <NotificationProvider>{children}</NotificationProvider>,
  });
  act(() => {
    result.current.addNotification(getApiErrorMessage(new DOMException('cancelled', 'AbortError')), 'error');
  });
  expect(result.current.notifications).toEqual([]);
  expect(jest.getTimerCount()).toBe(0);
  unmount();
  jest.useRealTimers();
});
