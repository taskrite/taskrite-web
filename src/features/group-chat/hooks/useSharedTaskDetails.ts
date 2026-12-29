import React from 'react';
import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import { useAuth } from '@/context/AuthContext';
import { useProduct } from '@/context/ProductContext';
import { useWorkspaceExperience } from '@/context/WorkspaceExperienceContext';
import type { Task } from '../types';

export function useSharedTaskDetails(taskId: number) {
  const { user } = useAuth();
  const { currentProductId } = useProduct();
  const { isRestrictedSupportUser, isLoading, productRoleName } = useWorkspaceExperience();
  const key = `${user?.userId}:${currentProductId}:${productRoleName}:${taskId}:${isRestrictedSupportUser}:${isLoading}`;
  const [result, setResult] = React.useState<{ key: string; task: Task | null } | null>(null);
  const allowed = Boolean(
    user?.userId && Number.isSafeInteger(taskId) && taskId > 0 && !isRestrictedSupportUser && !isLoading,
  );

  React.useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    void authFetch(API_URLS.chatTask(taskId))
      .then(async response => {
        if (!response.ok) throw new Error('Task unavailable');
        const task: Task = await response.json();
        if (task.taskId !== taskId) throw new Error('Task identity mismatch');
        if (!cancelled) setResult({ key, task });
      })
      .catch(() => {
        if (!cancelled) setResult({ key, task: null });
      });
    return () => {
      cancelled = true;
    };
  }, [allowed, key, taskId]);

  return {
    task: allowed && result?.key === key ? result.task : null,
    loading: isLoading || (allowed && result?.key !== key),
  };
}
