import React from 'react';
import { fetchAllSprintsForProduct, fetchTaskAssignees } from '@/features/task-management/api/taskApi';
import { useProductColumns } from '@/features/task-management/hooks/useProductColumns';
import type { ProjectUserOption } from '@/features/task-management/types';
import type { SprintItem } from '@/features/task-management/api/taskData';

/**
 * Board columns, open sprints and assignable people of the product a ticket is converted in. Each list loads on
 * its own; a list that fails stays empty and the server keeps its defaults (default column, ticket assignee,
 * no sprint) for that field.
 */
export function useConversionTargets(productId: number | null | undefined) {
  const { columns, columnLoadState } = useProductColumns(productId);
  const [people, setPeople] = React.useState<ProjectUserOption[]>([]);
  const [sprints, setSprints] = React.useState<SprintItem[]>([]);
  const [loadingOptions, setLoadingOptions] = React.useState(true);

  React.useEffect(() => {
    if (!productId) return;
    const controller = new AbortController();
    setLoadingOptions(true);
    void Promise.allSettled([
      fetchTaskAssignees(productId, controller.signal),
      fetchAllSprintsForProduct(productId, { signal: controller.signal }),
    ]).then(([assignees, sprintList]) => {
      if (controller.signal.aborted) return;
      setPeople(assignees.status === 'fulfilled' ? assignees.value.users : []);
      setSprints(
        sprintList.status === 'fulfilled'
          ? sprintList.value.filter(
              sprint => !sprint.isBacklog && sprint.status !== 'completed' && sprint.status !== 'cancelled',
            )
          : [],
      );
      setLoadingOptions(false);
    });
    return () => controller.abort();
  }, [productId]);

  return {
    columns,
    people,
    sprints,
    loading: loadingOptions || columnLoadState === 'loading' || columnLoadState === 'retrying',
  };
}
