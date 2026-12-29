import { useCallback, useEffect, useRef, useState } from 'react';
import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';

/** Own exactly one preview URL; abandoned downloads must not reopen the preview. */
export function useCdnLightbox() {
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [lightboxName, setLightboxName] = useState('');
  const ownedUrl = useRef<string | null>(null);
  const request = useRef<AbortController | null>(null);
  const generation = useRef(0);
  const mounted = useRef(false);

  const releaseUrl = useCallback(() => {
    if (ownedUrl.current) URL.revokeObjectURL(ownedUrl.current);
    ownedUrl.current = null;
  }, []);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      generation.current += 1;
      request.current?.abort();
      request.current = null;
      releaseUrl();
    };
  }, [releaseUrl]);

  const openLightbox = useCallback(
    async (fileId: number, fileName: string) => {
      const currentGeneration = ++generation.current;
      request.current?.abort();
      const controller = new AbortController();
      request.current = controller;
      try {
        const response = await authFetch(API_URLS.cdnFileServe(fileId), { signal: controller.signal });
        if (!response.ok) return;
        const blob = await response.blob();
        if (!mounted.current || controller.signal.aborted || generation.current !== currentGeneration) return;
        const url = URL.createObjectURL(blob);
        releaseUrl();
        ownedUrl.current = url;
        setLightboxUrl(url);
        setLightboxName(fileName);
      } catch {
        /* Keep the current preview when a download fails. */
      } finally {
        if (request.current === controller) request.current = null;
      }
    },
    [releaseUrl],
  );

  const closeLightbox = useCallback(() => {
    generation.current += 1;
    request.current?.abort();
    request.current = null;
    releaseUrl();
    setLightboxUrl(null);
    setLightboxName('');
  }, [releaseUrl]);

  return { lightboxUrl, lightboxName, openLightbox, closeLightbox };
}
