import React from 'react';
import { useLocation } from 'react-router-dom';

/** Restores the directory's scroll position when the user returns to the same query. */
export function useDirectoryScrollMemory(scope: string, listQuery: string, loading: boolean) {
  const location = useLocation();
  const rootRef = React.useRef<HTMLDivElement>(null);
  const restored = React.useRef('');
  const storageKey = `taskrite:support-directory:${scope}:${listQuery}`;

  const rememberPosition = () => {
    try {
      sessionStorage.setItem(storageKey, String(rootRef.current?.scrollTop || 0));
    } catch {
      /* non-critical; safe to ignore */
    }
  };

  React.useLayoutEffect(() => {
    const visit = `${location.key}:${storageKey}`;
    if (loading || restored.current === visit) return;
    const frame = requestAnimationFrame(() => {
      try {
        if (rootRef.current) rootRef.current.scrollTop = Math.max(0, Number(sessionStorage.getItem(storageKey)) || 0);
      } catch {
        /* non-critical; safe to ignore */
      }
      restored.current = visit;
    });
    return () => cancelAnimationFrame(frame);
  }, [loading, location.key, storageKey]);

  return { rootRef, rememberPosition };
}
