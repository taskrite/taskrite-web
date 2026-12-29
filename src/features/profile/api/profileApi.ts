import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import { buildBase64UploadPayload } from '@/lib/files/base64Upload';
import type { ProfileDraft } from '../utils/profileSnapshot';

const jsonRequest = (method: 'POST' | 'PUT', body: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

// These return the raw response: the page treats a refused request (401/403) differently from a failed one.
export const requestProfile = (productId: number) => authFetch(API_URLS.userProfile(productId));

export const requestProfileUpdate = (productId: number, { name, surName, description }: ProfileDraft) =>
  authFetch(API_URLS.userProfile(productId), jsonRequest('PUT', { name, surName, description }));

export const requestAvatarUpload = (productId: number, image: Awaited<ReturnType<typeof buildBase64UploadPayload>>) =>
  authFetch(API_URLS.userProfileAvatarBase64(productId), jsonRequest('POST', image));
