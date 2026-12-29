import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { authFetch } from '@/lib/api/apiClient';
import { useCdnLightbox } from '../useCdnLightbox';

jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
const fetchMock = authFetch as jest.MockedFunction<typeof authFetch>;
const liveUrls = new Set<string>();
let sequence = 0;
const originalCreate = URL.createObjectURL;
const originalRevoke = URL.revokeObjectURL;
function response(): Response {
  return { ok: true, blob: async () => new Blob(['image']) } as Response;
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => {
    resolve = done;
  });
  return { promise, resolve };
}

beforeEach(() => {
  fetchMock.mockReset();
  liveUrls.clear();
  sequence = 0;
  URL.createObjectURL = jest.fn(() => {
    const url = `blob:preview-${++sequence}`;
    liveUrls.add(url);
    return url;
  });
  URL.revokeObjectURL = jest.fn(url => {
    liveUrls.delete(url);
  });
});
afterEach(() => {
  URL.createObjectURL = originalCreate;
  URL.revokeObjectURL = originalRevoke;
});

test('replacement owns at most one URL and close/unmount release it', async () => {
  fetchMock.mockImplementation(async () => response());
  const { result, unmount } = renderHook(() => useCdnLightbox());
  for (let i = 1; i <= 20; i++) {
    await act(async () => {
      await result.current.openLightbox(i, `image-${i}`);
    });
    expect(liveUrls.size).toBe(1);
    expect(result.current.lightboxName).toBe(`image-${i}`);
  }
  act(() => result.current.closeLightbox());
  expect(liveUrls.size).toBe(0);
  expect(result.current.lightboxUrl).toBeNull();
  await act(async () => {
    await result.current.openLightbox(21, 'last');
  });
  unmount();
  expect(liveUrls.size).toBe(0);
  expect(URL.revokeObjectURL).toHaveBeenCalledTimes(21);
});

test('latest open wins even when transport ignores cancellation', async () => {
  const first = deferred<Response>();
  fetchMock.mockReturnValueOnce(first.promise).mockResolvedValueOnce(response());
  const { result } = renderHook(() => useCdnLightbox());
  let pending!: Promise<void>;
  act(() => {
    pending = result.current.openLightbox(1, 'old');
  });
  const firstSignal = fetchMock.mock.calls[0][1]?.signal;
  await act(async () => {
    await result.current.openLightbox(2, 'new');
  });
  expect(firstSignal?.aborted).toBe(true);
  await act(async () => {
    first.resolve(response());
    await pending;
  });
  expect(result.current.lightboxName).toBe('new');
  expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
});

test.each(['close', 'unmount'] as const)('%s invalidates a pending blob and aborts its request', async action => {
  const blob = deferred<Blob>();
  fetchMock.mockResolvedValue({ ok: true, blob: () => blob.promise } as Response);
  const { result, unmount } = renderHook(() => useCdnLightbox());
  let pending!: Promise<void>;
  await act(async () => {
    pending = result.current.openLightbox(1, 'late');
  });
  if (action === 'close') act(() => result.current.closeLightbox());
  else unmount();
  expect(fetchMock.mock.calls[0][1]?.signal?.aborted).toBe(true);
  await act(async () => {
    blob.resolve(new Blob(['late']));
    await pending;
  });
  expect(URL.createObjectURL).not.toHaveBeenCalled();
  expect(liveUrls.size).toBe(0);
  expect(result.current.lightboxUrl).toBeNull();
});

test('failed or non-OK replacement retains current preview', async () => {
  fetchMock
    .mockResolvedValueOnce(response())
    .mockResolvedValueOnce({ ok: false } as Response)
    .mockRejectedValueOnce(new Error('download failed'));
  const { result } = renderHook(() => useCdnLightbox());
  await act(async () => {
    await result.current.openLightbox(1, 'kept');
  });
  const url = result.current.lightboxUrl;
  await act(async () => {
    await result.current.openLightbox(2, 'bad');
    await result.current.openLightbox(3, 'failed');
  });
  expect(result.current.lightboxUrl).toBe(url);
  expect(result.current.lightboxName).toBe('kept');
  expect(liveUrls.size).toBe(1);
});

test('StrictMode effect replay leaves resource ownership usable', async () => {
  fetchMock.mockResolvedValue(response());
  const { result, unmount } = renderHook(() => useCdnLightbox(), {
    wrapper: ({ children }: React.PropsWithChildren) => <React.StrictMode>{children}</React.StrictMode>,
  });
  await act(async () => {
    await result.current.openLightbox(1, 'strict');
  });
  expect(liveUrls.size).toBe(1);
  unmount();
  expect(liveUrls.size).toBe(0);
});
