import { createCanonicalReactionQueue } from '../canonicalReactionQueue';

const flush = async () => {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
};
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
};
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());
test('100 duplicate/reordered invalidations share one canonical request; event action is irrelevant', async () => {
  const load = jest.fn(async () => []),
    apply = jest.fn();
  const queue = createCanonicalReactionQueue({ load, apply, denied: jest.fn() });
  for (let i = 0; i < 100; i++) queue.invalidate('1');
  jest.advanceTimersByTime(150);
  await flush();
  expect(load).toHaveBeenCalledTimes(1);
  expect(apply).toHaveBeenCalledWith('1', []);
  queue.dispose();
});
test('an event during a read rejects that response and schedules one trailing read', async () => {
  const first = deferred<string[]>();
  const load = jest.fn().mockReturnValueOnce(first.promise).mockResolvedValueOnce([]);
  const apply = jest.fn();
  const queue = createCanonicalReactionQueue({ load, apply, denied: jest.fn() });
  queue.invalidate('1');
  jest.advanceTimersByTime(150);
  queue.invalidate('1');
  first.resolve(['stale']);
  await flush();
  expect(apply).not.toHaveBeenCalled();
  jest.advanceTimersByTime(150);
  await flush();
  expect(load).toHaveBeenCalledTimes(2);
  expect(apply).toHaveBeenCalledWith('1', []);
  queue.dispose();
});
test('scope disposal aborts and rejects late responses', async () => {
  const response = deferred<string[]>(),
    apply = jest.fn();
  let signal!: AbortSignal;
  const queue = createCanonicalReactionQueue({
    load: (_id, s) => {
      signal = s;
      return response.promise;
    },
    apply,
    denied: jest.fn(),
  });
  queue.invalidate('1');
  jest.advanceTimersByTime(150);
  queue.dispose();
  response.resolve(['old account']);
  await flush();
  expect(signal.aborted).toBe(true);
  expect(apply).not.toHaveBeenCalled();
});
test('at most four snapshot requests run concurrently', async () => {
  const response = deferred<string[]>(),
    load = jest.fn(() => response.promise);
  const queue = createCanonicalReactionQueue({ load, apply: jest.fn(), denied: jest.fn() });
  for (let i = 1; i <= 20; i++) queue.invalidate(String(i));
  jest.advanceTimersByTime(150);
  expect(load).toHaveBeenCalledTimes(4);
  queue.dispose();
  response.resolve([]);
  await flush();
});
test.each([401, 403])('authorization %i clears the queue without accepting a snapshot', async status => {
  const denied = jest.fn(),
    apply = jest.fn();
  const queue = createCanonicalReactionQueue({
    load: async () => {
      throw { status };
    },
    apply,
    denied,
  });
  queue.invalidate('1');
  jest.advanceTimersByTime(150);
  await flush();
  expect(denied).toHaveBeenCalledTimes(1);
  expect(apply).not.toHaveBeenCalled();
  queue.invalidate('2');
  jest.advanceTimersByTime(1000);
  expect(denied).toHaveBeenCalledTimes(1);
});
test('transient failure does not spin or invent state; a later invalidation can recover', async () => {
  const load = jest.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([]),
    apply = jest.fn();
  const queue = createCanonicalReactionQueue({ load, apply, denied: jest.fn() });
  queue.invalidate('1');
  jest.advanceTimersByTime(150);
  await flush();
  jest.advanceTimersByTime(10000);
  expect(load).toHaveBeenCalledTimes(1);
  expect(apply).not.toHaveBeenCalled();
  queue.invalidate('1');
  jest.advanceTimersByTime(150);
  await flush();
  expect(apply).toHaveBeenCalledWith('1', []);
  queue.dispose();
});
