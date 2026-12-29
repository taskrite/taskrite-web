// Type-safe readers for values caught in `catch (error: unknown)`.

const field = (error: unknown, key: string): unknown =>
  typeof error === 'object' && error !== null ? (error as Record<string, unknown>)[key] : undefined;

/** True for fetch/AbortController cancellations, which callers usually ignore. */
export function isAbortError(error: unknown): boolean {
  return field(error, 'name') === 'AbortError';
}

/** HTTP status carried by an API error, when there is one. */
export function errorStatus(error: unknown): number | undefined {
  const status = field(error, 'status');
  return typeof status === 'number' ? status : undefined;
}

/** The error's message, or an empty string. */
export function errorMessage(error: unknown): string {
  const message = field(error, 'message');
  return typeof message === 'string' ? message : '';
}
