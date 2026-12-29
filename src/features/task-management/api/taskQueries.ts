import React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchProductGitLabConfigs,
  fetchAllSprintsForProduct,
  fetchTaskAssignees,
  fetchTaskSummariesForProduct,
  type TaskAssignableAssigneesResult,
} from './taskApi';
import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import type { GitLabIntegrationConfig } from '../types';
import { type SprintItem, type TaskItem } from './taskData';

export const taskQueryKeys = {
  all: ['task-management'] as const,
  product: (productId: number | null | undefined) =>
    [...taskQueryKeys.all, 'product', productId ?? 'no-product'] as const,
  tasks: (productId: number | null | undefined, currentSprintOnly: boolean) =>
    [...taskQueryKeys.product(productId), 'tasks', { currentSprintOnly }] as const,
  detail: (taskId: number | null | undefined) => [...taskQueryKeys.all, 'detail', taskId ?? 'no-task'] as const,
  comments: (taskId: number | null | undefined) => [...taskQueryKeys.detail(taskId), 'comments'] as const,
  notes: (taskId: number | null | undefined) => [...taskQueryKeys.detail(taskId), 'notes'] as const,
  subtasks: (taskId: number | null | undefined) => [...taskQueryKeys.detail(taskId), 'subtasks'] as const,
  history: (taskId: number | null | undefined) => [...taskQueryKeys.detail(taskId), 'history'] as const,
  columns: (productId: number | null | undefined) => [...taskQueryKeys.product(productId), 'columns'] as const,
  sprints: (productId: number | null | undefined) => [...taskQueryKeys.product(productId), 'sprints'] as const,
  assignees: (productId: number | null | undefined) => [...taskQueryKeys.product(productId), 'assignees'] as const,
  gitLabConfigs: (productId: number | null | undefined) =>
    [...taskQueryKeys.product(productId), 'gitlab-configs'] as const,
};

const PARTIAL_SUMMARY = Symbol('taskrite.partialTaskSummary');
type PartialTaskSummary = TaskItem[] & { [PARTIAL_SUMMARY]?: { totalCount: number } };

/** True while the board shows only the first summary page and the remaining pages are still loading. */
export function isPartialTaskSummary(tasks: readonly unknown[] | null | undefined): boolean {
  return Boolean(tasks && (tasks as PartialTaskSummary)[PARTIAL_SUMMARY]);
}

export function markPartialTaskSummary(items: TaskItem[], totalCount: number): TaskItem[] {
  const partial = items.slice() as PartialTaskSummary;
  Object.defineProperty(partial, PARTIAL_SUMMARY, { value: { totalCount }, enumerable: false });
  return partial;
}

/**
 * Product-level task capabilities (sprint management, deleting tasks) for showing or hiding actions. Fails closed:
 * until the answer arrives, or if it cannot be read, destructive actions stay hidden. The server re-authorizes anyway.
 */
export function useProductTaskPermissionsQuery(productId: number | null | undefined) {
  const [data, setData] = React.useState<{ canManageSprints: boolean; canDeleteTasks: boolean } | undefined>(undefined);
  React.useEffect(() => {
    setData(undefined);
    if (!productId) return;
    const controller = new AbortController();
    (async () => {
      try {
        const response = await authFetch(API_URLS.taskProductPermissions(productId), { signal: controller.signal });
        const body = response?.ok ? await response.json().catch(() => ({})) : {};
        if (!controller.signal.aborted)
          setData({
            canManageSprints: Boolean(body?.canManageSprints ?? body?.CanManageSprints),
            canDeleteTasks: Boolean(body?.canDeleteTasks ?? body?.CanDeleteTasks),
          });
      } catch {
        if (!controller.signal.aborted) setData({ canManageSprints: false, canDeleteTasks: false });
      }
    })();
    return () => controller.abort();
  }, [productId]);
  return { data };
}

export function useCurrentSprintTasksQuery(productId: number | null | undefined, currentSprintOnly = true) {
  const queryClient = useQueryClient();
  const queryKey = taskQueryKeys.tasks(productId, currentSprintOnly);
  return useQuery<TaskItem[], Error>({
    queryKey,
    queryFn: ({ signal }) =>
      fetchTaskSummariesForProduct(productId as number, {
        currentSprintOnly,
        signal,
        // First load only: publish page one so columns render before the full snapshot. A refetch keeps the
        // complete cached board instead of briefly dropping tasks.
        onFirstPage: (items, totalCount) => {
          if (signal.aborted || queryClient.getQueryData(queryKey) !== undefined) return;
          queryClient.setQueryData(queryKey, markPartialTaskSummary(items, totalCount));
        },
      }),
    enabled: Boolean(productId),
  });
}

export function useProductSprintsQuery(productId: number | null | undefined) {
  return useQuery<SprintItem[], Error>({
    queryKey: taskQueryKeys.sprints(productId),
    queryFn: async () => {
      return fetchAllSprintsForProduct(productId as number);
    },
    enabled: Boolean(productId),
  });
}

/**
 * Membership and integrations change on other pages (project settings), so these refetch whenever a screen
 * mounts while still rendering the cached value immediately (stale-while-revalidate).
 */
const REVALIDATE_ON_MOUNT = { staleTime: 0 } as const;

export function useTaskAssigneesQuery(productId: number | null | undefined) {
  return useQuery<TaskAssignableAssigneesResult, Error>({
    queryKey: taskQueryKeys.assignees(productId),
    queryFn: ({ signal }) => fetchTaskAssignees(productId as number, signal),
    enabled: Boolean(productId),
    ...REVALIDATE_ON_MOUNT,
  });
}

export function useProductGitLabConfigsQuery(productId: number | null | undefined) {
  return useQuery<GitLabIntegrationConfig[], Error>({
    queryKey: taskQueryKeys.gitLabConfigs(productId),
    queryFn: ({ signal }) => fetchProductGitLabConfigs(productId as number, signal),
    enabled: Boolean(productId),
    ...REVALIDATE_ON_MOUNT,
  });
}
