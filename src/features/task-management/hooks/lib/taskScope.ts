/** Errors thrown when the product/session changed while a request was in flight; the result is simply dropped. */
export const isScopeExpired = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && (error as { scopeExpired?: unknown }).scopeExpired === true;

export const scopeExpiredError = () => Object.assign(new Error('Task scope expired'), { scopeExpired: true });
