import { API_BASE_URL } from '@/config/apiConfig';

const SAFE_IMAGE_PROTOCOLS = new Set(['http:', 'https:']);

export function resolveProfileImageUrl(value?: string | null): string | undefined {
  const rawValue = typeof value === 'string' ? value.trim() : '';
  if (!rawValue) return undefined;

  try {
    const parsed = new URL(rawValue, API_BASE_URL);
    if (!SAFE_IMAGE_PROTOCOLS.has(parsed.protocol)) return undefined;

    // Only the API itself may be plain HTTP, which happens on a computer that runs everything locally.
    if (import.meta.env.PROD && parsed.protocol !== 'https:' && parsed.origin !== new URL(API_BASE_URL).origin) {
      return undefined;
    }

    return parsed.toString();
  } catch {
    return undefined;
  }
}

export function getProfileImageValue(source: unknown): string | undefined {
  if (!source || typeof source !== 'object') return undefined;
  const record = source as Record<string, unknown>;
  const value =
    record.avatarUrl ??
    record.AvatarUrl ??
    record.profileImageUrl ??
    record.ProfileImageUrl ??
    record.photoUrl ??
    record.PhotoUrl;

  return typeof value === 'string' ? value : undefined;
}
