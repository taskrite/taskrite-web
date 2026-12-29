import React from 'react';
import {
  acquirePrivateImage,
  privateImagePath,
  privateImageRevision,
  privateImagesBlocked,
  subscribePrivateImages,
} from '@/lib/images/privateImages';

// Plain static assets/data previews keep their existing behavior. Private API images
// are fetched with authFetch; a Bearer token is never placed in an image URL.
export function useAuthenticatedImage(src?: string) {
  const revision = React.useSyncExternalStore(subscribePrivateImages, privateImageRevision, privateImageRevision);
  const privatePath = privateImagePath(src);
  const blocked = privateImagesBlocked();
  const key = `${revision}:${privatePath}`;
  const [loaded, setLoaded] = React.useState<{ key: string; url: string } | null>(null);
  React.useEffect(() => {
    if (!privatePath || blocked) return;
    let active = true;
    const request = acquirePrivateImage(privatePath);
    void request.promise
      .then(url => {
        if (active) setLoaded({ key, url });
      })
      .catch(() => {
        if (active) setLoaded(null);
      });
    return () => {
      active = false;
      request.release();
    };
  }, [privatePath, key, blocked]);
  const resolved = privatePath ? (loaded?.key === key ? loaded.url : undefined) : src;
  return { resolved, isPrivate: !!privatePath };
}

export default function AuthenticatedImage({
  src,
  alt = '',
  fallback,
  ...props
}: React.ImgHTMLAttributes<HTMLImageElement> & { fallback?: React.ReactNode }) {
  const { resolved, isPrivate } = useAuthenticatedImage(src);
  if (!resolved && isPrivate && fallback !== undefined) return <>{fallback}</>;
  // Never give <img> a private endpoint as src: native image requests omit Bearer auth.
  return (
    <img
      {...props}
      alt={alt}
      src={resolved}
      style={{ ...props.style, ...(!resolved && isPrivate ? { visibility: 'hidden' } : {}) }}
    />
  );
}
