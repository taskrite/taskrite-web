import React from 'react';
import type { DeskScope } from './useDeskNotices';

const POLL_MS = 30_000;

/** Quiet background refresh while the page is visible. */
export function useDeskPolling(scope: DeskScope, refresh: () => void) {
  const latestRefresh = React.useRef(refresh);
  latestRefresh.current = refresh;
  React.useEffect(() => {
    if (!scope.enabled) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') latestRefresh.current();
    }, POLL_MS);
    return () => window.clearInterval(id);
  }, [scope.enabled, scope.key]);
}
