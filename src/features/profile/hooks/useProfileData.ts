import React from 'react';
import { useAuth } from '@/context/AuthContext';
import { useProduct } from '@/context/ProductContext';
import { useAsyncScope } from '@/hooks/useAsyncScope';
import { buildBase64UploadPayload } from '@/lib/files/base64Upload';
import { requestAvatarUpload, requestProfile, requestProfileUpdate } from '../api/profileApi';
import {
  EMPTY_PROFILE,
  mapProfile,
  readAvatarUrl,
  type ProfileDraft,
  type ProfileSnapshot,
} from '../utils/profileSnapshot';

/** `ignored`: not sent, or the answer arrived for a user or product that is no longer open. */
export type ProfileSaveResult = 'saved' | 'refused' | 'failed' | 'ignored';

const isDenied = (status: number) => status === 401 || status === 403;

/** Other parts of the app (sidebar, chat) show the name and picture too. */
function announceProfile(profile: ProfileSnapshot) {
  window.dispatchEvent(
    new CustomEvent('taskrite:profile-updated', {
      detail: {
        name: `${profile.name} ${profile.surName}`.trim(),
        email: profile.email,
        avatarUrl: profile.avatarUrl,
        role: profile.role,
      },
    }),
  );
}

/**
 * The signed-in person's profile in the selected product. `onDenied` must be stable; it closes whatever still shows
 * the profile when the server refuses access.
 */
export function useProfileData({ onDenied }: { onDenied: () => void }) {
  const { user } = useAuth();
  const { currentProductId, currentAccountId, validationRevision } = useProduct();
  const scope = useAsyncScope(JSON.stringify([user?.userId, currentAccountId, currentProductId, validationRevision]));
  const [profile, setProfile] = React.useState<ProfileSnapshot>(EMPTY_PROFILE);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loaded, setLoaded] = React.useState(false);
  const [failureStatus, setFailureStatus] = React.useState<number | null>(null);
  const [retryCount, setRetryCount] = React.useState(0);
  const saving = React.useRef(false);

  React.useLayoutEffect(() => {
    setProfile(EMPTY_PROFILE);
    setLoaded(false);
    setFailureStatus(null);
    setIsLoading(true);
  }, [scope.key]);

  React.useEffect(() => {
    let cancelled = false;
    const owns = scope.capture();
    const isCurrent = () => !cancelled && owns();

    const load = async () => {
      if (currentProductId == null || !user?.userId) {
        setIsLoading(false);
        return;
      }
      try {
        setIsLoading(true);
        setFailureStatus(null);
        const response = await requestProfile(currentProductId);
        if (!response.ok) {
          if (!isCurrent()) return;
          setFailureStatus(response.status);
          setIsLoading(false);
          if (isDenied(response.status)) onDenied();
          return;
        }
        const nextProfile = mapProfile(await response.json());
        if (!isCurrent()) return;
        setProfile(nextProfile);
        setLoaded(true);
        setIsLoading(false);
      } catch {
        if (!isCurrent()) return;
        setFailureStatus(500);
        setIsLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [currentProductId, user?.userId, retryCount, scope, onDenied]);

  const denyAccess = (status: number) => {
    onDenied();
    setProfile(EMPTY_PROFILE);
    setLoaded(false);
    setFailureStatus(status);
  };

  /** One write at a time; `write` returns the refused response, or the profile as it is after the write. */
  const save = async (
    write: (productId: number, owns: () => boolean) => Promise<ProfileSnapshot | Response | null>,
  ): Promise<ProfileSaveResult> => {
    if (currentProductId == null || !loaded || saving.current) return 'ignored';
    const owns = scope.capture();
    saving.current = true;
    try {
      const result = await write(currentProductId, owns);
      if (!result || !owns()) return 'ignored';
      if ('status' in result) {
        if (isDenied(result.status)) denyAccess(result.status);
        return 'refused';
      }
      setProfile(result);
      announceProfile(result);
      return 'saved';
    } catch {
      return owns() ? 'failed' : 'ignored';
    } finally {
      saving.current = false;
    }
  };

  const saveDraft = (draft: ProfileDraft) =>
    save(async productId => {
      const response = await requestProfileUpdate(productId, draft);
      return response.ok ? { ...profile, ...draft } : response;
    });

  const uploadAvatar = (file: File) =>
    save(async (productId, owns) => {
      const image = await buildBase64UploadPayload(file);
      if (!owns()) return null;
      const response = await requestAvatarUpload(productId, image);
      if (!response.ok) return response;
      const avatarUrl = readAvatarUrl(await response.json().catch(() => ({})));
      if (!avatarUrl) throw new Error('Missing avatar URL');
      return { ...profile, avatarUrl };
    });

  return {
    profile,
    isLoading,
    loaded,
    failureStatus,
    isDenied: failureStatus !== null && isDenied(failureStatus),
    retry: () => setRetryCount(count => count + 1),
    isSaving: () => saving.current,
    saveDraft,
    uploadAvatar,
  };
}
