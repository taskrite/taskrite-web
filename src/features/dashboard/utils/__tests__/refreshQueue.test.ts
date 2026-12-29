import { createRefreshQueue } from '../refreshQueue';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const flush = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

test('a burst of events causes one refresh', () => {
  const refresh = jest.fn(async () => {});
  const queue = createRefreshQueue(refresh, 180);
  queue.schedule();
  jest.advanceTimersByTime(100);
  queue.schedule();
  expect(refresh).not.toHaveBeenCalled();
  jest.advanceTimersByTime(80);
  expect(refresh).toHaveBeenCalledTimes(1);
});

test('events during a refresh cause exactly one more after it', async () => {
  let finish = () => {};
  const refresh = jest.fn(() => new Promise<void>(resolve => (finish = resolve)));
  const queue = createRefreshQueue(refresh, 180);
  queue.schedule();
  jest.advanceTimersByTime(180);
  queue.schedule();
  jest.advanceTimersByTime(180);
  queue.schedule();
  jest.advanceTimersByTime(180);
  expect(refresh).toHaveBeenCalledTimes(1);
  finish();
  await flush();
  jest.advanceTimersByTime(180);
  expect(refresh).toHaveBeenCalledTimes(2);
});

test('nothing runs after the queue was stopped', async () => {
  let finish = () => {};
  const refresh = jest.fn(() => new Promise<void>(resolve => (finish = resolve)));
  const queue = createRefreshQueue(refresh, 180);
  queue.schedule();
  jest.advanceTimersByTime(180);
  queue.schedule();
  jest.advanceTimersByTime(180);
  queue.stop();
  finish();
  await flush();
  queue.schedule();
  jest.advanceTimersByTime(1000);
  expect(refresh).toHaveBeenCalledTimes(1);
});
