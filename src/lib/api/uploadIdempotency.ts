const pending = new WeakMap<object, Map<string, string>>();

const newId = (): string => {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};

export function prepareUploadIdempotency(options: RequestInit, scope: string, enabled: boolean) {
  const unchanged = { options, complete: (_succeeded: boolean) => undefined };
  if (!enabled || !(options.body instanceof FormData)) return unchanged;
  const file = options.body.get('file');
  if (!file || typeof file === 'string') return unchanged;
  const headers = new Headers(options.headers);
  if (headers.has('Idempotency-Key')) return unchanged;
  let attempts = pending.get(file);
  if (!attempts) {
    attempts = new Map();
    pending.set(file, attempts);
  }
  const id = attempts.get(scope) ?? newId();
  attempts.set(scope, id);
  headers.set('Idempotency-Key', id);
  return {
    options: { ...options, headers },
    complete: (succeeded: boolean) => {
      if (succeeded && attempts?.get(scope) === id) attempts.delete(scope);
    },
  };
}
