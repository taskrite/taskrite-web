import { useEffect, useState } from 'react';

/** The server accepts another code request after this long. */
export const RESEND_COOLDOWN_SECONDS = 60;

/** Seconds left until an action may be repeated; counts down once per second. */
export function useCooldown() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (seconds <= 0) return;
    const timer = window.setTimeout(() => setSeconds(current => current - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [seconds]);
  return [seconds, setSeconds] as const;
}
