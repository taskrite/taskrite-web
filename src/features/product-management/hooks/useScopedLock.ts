import React from 'react';

/** Lock that lets one request run at a time; a change of `scopeKey` releases it for the new scope. */
export function useScopedLock(scopeKey: string) {
  const lock = React.useRef(false);
  React.useLayoutEffect(() => {
    lock.current = false;
  }, [scopeKey]);
  return lock;
}
