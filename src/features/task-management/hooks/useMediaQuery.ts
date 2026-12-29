import React from 'react';

/** True while the media query matches; false where matchMedia is unavailable (SSR, tests). */
export function useMediaQuery(query: string): boolean {
  const subscribe = React.useCallback(
    (onChange: () => void) => {
      if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return () => undefined;
      const list = window.matchMedia(query);
      // Some browsers and device emulators resize without a "change" event on the list: read on resize too.
      list.addEventListener('change', onChange);
      window.addEventListener('resize', onChange);
      return () => {
        list.removeEventListener('change', onChange);
        window.removeEventListener('resize', onChange);
      };
    },
    [query],
  );
  const read = () =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(query).matches;
  return React.useSyncExternalStore(subscribe, read, () => false);
}

/** Phone layout: the board shows one column at a time and the task detail gets its compact summary. */
export const PHONE_QUERY = '(max-width: 639px)';
