import React from 'react';
import { fetchAllSprintsForProduct } from '@/features/task-management/api/taskApi';
import { datedSprints, type DatedSprint } from '../utils/periodMode';

/** Sprints that have dates; the period can follow them without picking dates. */
export function useDatedSprints(productId: number | null | undefined, enabled: boolean) {
  const [sprints, setSprints] = React.useState<DatedSprint[]>([]);
  const [failed, setFailed] = React.useState(false);
  React.useEffect(() => {
    if (!productId || !enabled) return;
    const controller = new AbortController();
    setFailed(false);
    fetchAllSprintsForProduct(productId, { signal: controller.signal })
      .then(items => {
        if (!controller.signal.aborted) setSprints(datedSprints(items));
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [enabled, productId]);
  return { sprints, failed };
}
