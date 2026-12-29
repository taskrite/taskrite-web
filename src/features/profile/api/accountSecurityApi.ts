import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';

const base = () => `${API_URLS.baseurl}/api/account/security`;

export type AccountSession = {
  id: string;
  signedInAt: string;
  lastActiveAt: string;
  expiresAt: string;
  ipAddress?: string | null;
  isCurrent: boolean;
};

/** HTTP failure of an account-security call; `retryAfter` is in seconds when the server rate limited it. */
export class AccountSecurityError extends Error {
  constructor(
    public readonly status: number,
    public readonly retryAfter: number | null,
  ) {
    super(`Account security request failed (${status})`);
  }
}

async function ensureOk(response: Response) {
  if (response.ok) return;
  const retry = Number(response.headers?.get?.('retry-after'));
  throw new AccountSecurityError(response.status, Number.isFinite(retry) && retry > 0 ? retry : null);
}

const pick = (row: Record<string, unknown>, ...keys: string[]) =>
  keys.map(key => row[key]).find(value => value !== undefined);

export async function fetchAccountSessions(signal?: AbortSignal): Promise<AccountSession[]> {
  const response = await authFetch(`${base()}/sessions`, { signal });
  await ensureOk(response);
  const data = await response.json().catch(() => []);
  return (Array.isArray(data) ? data : [])
    .map((row: Record<string, unknown>) => ({
      id: String(pick(row, 'id', 'Id') ?? ''),
      signedInAt: String(pick(row, 'signedInAt', 'SignedInAt') ?? ''),
      lastActiveAt: String(pick(row, 'lastActiveAt', 'LastActiveAt') ?? ''),
      expiresAt: String(pick(row, 'expiresAt', 'ExpiresAt') ?? ''),
      ipAddress: (pick(row, 'ipAddress', 'IpAddress') as string | null | undefined) ?? null,
      isCurrent: Boolean(pick(row, 'isCurrent', 'IsCurrent')),
    }))
    .filter(session => session.id);
}

export async function revokeAccountSession(sessionId: string): Promise<void> {
  await ensureOk(await authFetch(`${base()}/sessions/${encodeURIComponent(sessionId)}`, { method: 'DELETE' }));
}

export async function revokeOtherAccountSessions(): Promise<number> {
  const response = await authFetch(`${base()}/sessions/revoke-others`, { method: 'POST' });
  await ensureOk(response);
  const data = (await response.json().catch(() => null)) as {
    revokedSessions?: number;
    RevokedSessions?: number;
  } | null;
  return Number(data?.revokedSessions ?? data?.RevokedSessions ?? 0);
}

export async function changeOwnPassword(payload: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<void> {
  await ensureOk(
    await authFetch(`${base()}/change-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  );
}
