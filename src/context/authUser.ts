import { jwtDecode } from 'jwt-decode';
import type { SessionProfile } from '@/lib/auth/accessToken';

export interface User {
  userId: number;
  username: string;
  role: 'admin' | 'user';
  name?: string;
  email?: string;
}

interface JWTPayload {
  nameid?: string;
  'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier'?: string;
  unique_name?: string;
  'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name'?: string;
  role?: string;
  'http://schemas.microsoft.com/ws/2008/06/identity/claims/role'?: string;
  exp: number;
  [key: string]: unknown;
}

/** The person an access token was issued to, or null when the token is expired or cannot be read. */
export function buildUserFromToken(accessToken: string, profile: SessionProfile): User | null {
  try {
    const claims = jwtDecode<JWTPayload>(accessToken);
    if (claims.exp * 1000 <= Date.now()) return null;

    const userId = claims.nameid || claims['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier'];
    const username = claims.unique_name || claims['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name'];
    const role = claims.role || claims['http://schemas.microsoft.com/ws/2008/06/identity/claims/role'];
    return {
      userId: userId ? Number(userId) : 0,
      username: username || 'Unknown',
      role: role === 'admin' ? 'admin' : 'user',
      name: profile.name,
      email: profile.email,
    };
  } catch {
    return null;
  }
}

export function isSameUser(left: User, right: User): boolean {
  return (
    left.userId === right.userId &&
    left.username === right.username &&
    left.role === right.role &&
    left.name === right.name &&
    left.email === right.email
  );
}
