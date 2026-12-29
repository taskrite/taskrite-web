import { useEffect, useRef } from 'react';

/** Moves focus to the alert when an error appears, so screen readers announce it. */
export function useErrorFocus(error: string) {
  const alertRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (error) alertRef.current?.focus();
  }, [error]);
  return alertRef;
}
