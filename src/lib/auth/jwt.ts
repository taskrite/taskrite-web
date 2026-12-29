const NAME_IDENTIFIER_CLAIM = 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier';

/** Reads the claims without checking the signature; only the server decides whether a token is valid. */
function decodePayload(token: string): Record<string, unknown> | null {
  try {
    const [, payload] = token.split('.');
    if (!payload) return null;
    return JSON.parse(window.atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
  } catch {
    return null;
  }
}

/** Expiry in epoch milliseconds, or null when the token cannot be read. */
export function readJwtExpiry(token: string): number | null {
  const exp = decodePayload(token)?.exp;
  return typeof exp === 'number' ? exp * 1000 : null;
}

/** Id of the person the token was issued to: empty when it names nobody, null when the token cannot be read. */
export function readJwtSubject(token: string): string | null {
  const claims = decodePayload(token);
  if (!claims) return null;
  return String(claims.nameid ?? claims.sub ?? claims[NAME_IDENTIFIER_CLAIM] ?? '');
}
