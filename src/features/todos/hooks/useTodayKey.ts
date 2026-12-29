import React from 'react';
import { localDayKey } from '@/lib/format/businessTime';

const REFRESH_MS = 60_000;

/** Today as `YYYY-MM-DD` in the time zone of the device; follows midnight while the page stays open. */
export function useTodayKey() {
  const [today, setToday] = React.useState(() => localDayKey(new Date()));
  React.useEffect(() => {
    const timer = window.setInterval(() => setToday(localDayKey(new Date())), REFRESH_MS);
    return () => window.clearInterval(timer);
  }, []);
  return today;
}
