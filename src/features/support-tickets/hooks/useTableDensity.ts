import React from 'react';
import type { SupportTableDensity } from '../components/queue/SupportDirectoryToolbar';

const STORAGE_KEY = 'taskrite.support.tableDensity';

function readDensity(): SupportTableDensity {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'compact' ? 'compact' : 'comfortable';
  } catch {
    return 'comfortable';
  }
}

/** Row height of the ticket table; remembered in this browser. */
export function useTableDensity() {
  const [density, setDensity] = React.useState(readDensity);
  const changeDensity = (next: SupportTableDensity) => {
    setDensity(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* preference only */
    }
  };
  return [density, changeDensity] as const;
}
