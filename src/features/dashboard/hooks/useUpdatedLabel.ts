import React from 'react';
import type { DashboardData } from '../types';
import { buildUpdatedLabel } from '../utils/statusLine';

const REFRESH_INTERVAL = 30_000;

/** "Updated n minutes ago" for the data on screen. */
export function useUpdatedLabel(data: DashboardData | null, locale: 'tr' | 'en') {
  const [updatedAt, setUpdatedAt] = React.useState<number | null>(null);
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    if (!data) return;
    const receivedAt = Date.now();
    setUpdatedAt(receivedAt);
    setNow(receivedAt);
  }, [data]);
  React.useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), REFRESH_INTERVAL);
    return () => window.clearInterval(timer);
  }, []);
  return buildUpdatedLabel(updatedAt, now, locale);
}
