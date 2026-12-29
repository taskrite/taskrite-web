import React from 'react';
import API_URLS from '@/config/apiConfig';
import { useAuth } from '@/context/AuthContext';
import { useProduct } from '@/context/ProductContext';
import { authFetch } from '@/lib/api/apiClient';
import { getProfileImageValue, resolveProfileImageUrl } from '@/lib/images/profileImageUrl';

export type ProfileSummary = { displayName: string; email: string; role: string; avatarUrl?: string };

// The top bar and the sidebar mount together; both read one request per user and product.
const inFlight = new Map<string, Promise<ProfileSummary | null>>();

function loadSummary(key: string, productId: number) {
  let request = inFlight.get(key);
  if (!request) {
    // Started inside a promise so a synchronous failure becomes a null summary, not a render error.
    request = Promise.resolve()
      .then(() => authFetch(API_URLS.userProfile(productId)))
      .then(async response => {
        if (!response.ok) return null;
        const data = await response.json().catch(() => ({}));
        return {
          displayName: `${data?.name ?? data?.Name ?? ''} ${data?.surName ?? data?.SurName ?? ''}`.trim(),
          email: String(data?.email ?? data?.Email ?? ''),
          role: String(data?.role ?? ''),
          avatarUrl: resolveProfileImageUrl(getProfileImageValue(data)),
        };
      })
      .catch(() => null)
      .finally(() => {
        inFlight.delete(key);
      });
    inFlight.set(key, request);
  }
  return request;
}

/** The signed-in user's name, e-mail, role label and avatar for the current product. */
export function useProfileSummary(): ProfileSummary | null {
  const { user } = useAuth();
  const { currentProductId } = useProduct();
  const [summary, setSummary] = React.useState<ProfileSummary | null>(null);

  React.useEffect(() => {
    if (!user || currentProductId == null) {
      setSummary(null);
      return;
    }
    let cancelled = false;
    void loadSummary(`${user.userId}:${currentProductId}`, currentProductId).then(next => {
      if (!cancelled) setSummary(next);
    });
    return () => {
      cancelled = true;
    };
  }, [currentProductId, user]);

  React.useEffect(() => {
    const handleProfileUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ name?: string; email?: string; avatarUrl?: string | null; role?: string }>)
        .detail;
      setSummary({
        displayName: detail?.name || '',
        email: detail?.email || '',
        role: detail?.role || '',
        avatarUrl: resolveProfileImageUrl(detail?.avatarUrl),
      });
    };
    window.addEventListener('taskrite:profile-updated', handleProfileUpdated);
    return () => window.removeEventListener('taskrite:profile-updated', handleProfileUpdated);
  }, []);

  return summary;
}
