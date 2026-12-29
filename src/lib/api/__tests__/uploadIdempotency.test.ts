import { prepareUploadIdempotency } from '../uploadIdempotency';

const originalCrypto = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
beforeAll(() =>
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { getRandomValues: (bytes: Uint8Array) => require('crypto').randomFillSync(bytes) },
  }),
);
afterAll(() => {
  if (originalCrypto) Object.defineProperty(globalThis, 'crypto', originalCrypto);
  else Reflect.deleteProperty(globalThis, 'crypto');
});

const file = new File(['synthetic'], 'fixture.txt', { type: 'text/plain' });
const request = () => {
  const body = new FormData();
  body.append('file', file);
  return { method: 'POST', body };
};
const id = (attempt: ReturnType<typeof prepareUploadIdempotency>) =>
  new Headers(attempt.options.headers).get('Idempotency-Key');

test('a failed or uncertain upload reuses its key and a confirmed success permits a new upload', () => {
  const first = prepareUploadIdempotency(request(), 'retry', true);
  expect(id(first)).toMatch(/^[a-f0-9-]{36}$/);
  first.complete(false);
  expect(id(prepareUploadIdempotency(request(), 'retry', true))).toBe(id(first));
  first.complete(true);
  expect(id(prepareUploadIdempotency(request(), 'retry', true))).not.toBe(id(first));
});
test('upload keys are isolated by account, session and resource scope', () => {
  expect(id(prepareUploadIdempotency(request(), 'account-a/product-1', true))).not.toBe(
    id(prepareUploadIdempotency(request(), 'account-b/product-2', true)),
  );
});
test('unrelated requests receive no upload key', () => {
  expect(id(prepareUploadIdempotency(request(), 'foreign', false))).toBeNull();
  expect(id(prepareUploadIdempotency({ method: 'GET' }, 'read', true))).toBeNull();
});
test('explicit caller keys are preserved', () => {
  expect(
    id(prepareUploadIdempotency({ ...request(), headers: { 'Idempotency-Key': 'caller-key' } }, 'explicit', true)),
  ).toBe('caller-key');
});
