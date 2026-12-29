import React from 'react';
import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';

/** Full name from the user's profile. Empty until it is known; the page works without it. */
export function useProfileDisplayName(productId: number | null, identityScope: string) {
  const [displayName, setDisplayName] = React.useState('');
  React.useEffect(() => {
    if (!productId) {
      setDisplayName('');
      return;
    }
    let cancelled = false;
    setDisplayName('');
    void authFetch(API_URLS.userProfile(productId))
      .then(async response => (response.ok ? response.json() : null))
      .then(profile => {
        if (cancelled || !profile) return;
        setDisplayName(`${profile.name ?? profile.Name ?? ''} ${profile.surName ?? profile.SurName ?? ''}`.trim());
      })
      .catch(() => {
        if (!cancelled) setDisplayName('');
      });
    return () => {
      cancelled = true;
    };
  }, [productId, identityScope]);
  return displayName;
}
