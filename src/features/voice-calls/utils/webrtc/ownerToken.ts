/** The server refuses to hand a call over to a tab whose token is shorter than this. */
export const MIN_OWNER_TOKEN_LENGTH = 32;

/** Secret that proves this tab owns a call when it resumes. Empty when the browser has no secure random source. */
export function createOwnerToken(): string {
  if (typeof crypto === 'undefined') return '';
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID() + crypto.randomUUID();
  if (!crypto.getRandomValues) return '';
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
}
