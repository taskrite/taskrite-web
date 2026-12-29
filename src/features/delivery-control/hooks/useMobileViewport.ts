import React from 'react';

const MOBILE_QUERY = '(max-width: 767px)';

function subscribe(notify: () => void) {
  const query = window.matchMedia?.(MOBILE_QUERY);
  query?.addEventListener('change', notify);
  return () => query?.removeEventListener('change', notify);
}
const isMobile = () => window.matchMedia?.(MOBILE_QUERY).matches ?? false;

/** Below this width the work table becomes a list of cards and the inspector a dialog. */
export const useMobileViewport = () => React.useSyncExternalStore(subscribe, isMobile, () => false);
