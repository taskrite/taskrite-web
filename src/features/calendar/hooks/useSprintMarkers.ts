import React from 'react';
import type { SprintItem } from '@/features/task-management';
import { fetchAllSprintsForProduct } from '@/features/task-management/api/taskApi';
import { buildSprintMarkers } from '../utils/sprintMarkers';

/** Sprint start and end days of the product. They are an extra: a failed load simply leaves the markers out. */
export function useSprintMarkers(productId: number | null, locale: string) {
  const [sprints, setSprints] = React.useState<SprintItem[]>([]);
  React.useEffect(() => {
    setSprints([]);
    if (!productId) return;
    const controller = new AbortController();
    fetchAllSprintsForProduct(productId, { signal: controller.signal })
      .then(items => {
        if (!controller.signal.aborted) setSprints(items);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [productId]);
  return React.useMemo(() => buildSprintMarkers(sprints, locale), [sprints, locale]);
}
