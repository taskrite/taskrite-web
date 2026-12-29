import React from 'react';
import type { useNavigate } from 'react-router-dom';
import { translate, type Locale } from '@/i18n';
import { isAbortError } from '@/lib/api/errorShape';
import { fetchTasksForProduct, type TaskItem } from '@/features/task-management';
import { fetchConfigs, fetchMergeRequests, type CoalescedRead } from '../api/gitLabApi';
import { gitLabErrorMessage, isAccessDenied } from '../utils/workspaceModel';
import type { GitLabConfig, MergeRequestItem } from '../types';

type MergeRequestRef = Pick<MergeRequestItem, 'configId' | 'iid'>;

type UseGitLabWorkspaceDataOptions = {
  productId: number | null;
  locale: Locale;
  read: CoalescedRead;
  /** Must keep a stable identity: a new one reloads the workspace. */
  onConfigsLoaded: (configs: GitLabConfig[]) => void;
  setSelectedMergeRequest: React.Dispatch<React.SetStateAction<MergeRequestItem | null>>;
};

/**
 * The lists every section works on: repository connections, their merge requests and the product's tasks.
 * It only provides the loaders; `useWorkspaceBootstrap` starts them after the permission request.
 */
export function useGitLabWorkspaceData({
  productId,
  locale,
  read,
  onConfigsLoaded,
  setSelectedMergeRequest,
}: UseGitLabWorkspaceDataOptions) {
  const [configs, setConfigs] = React.useState<GitLabConfig[]>([]);
  const [configError, setConfigError] = React.useState(false);
  const [mergeRequests, setMergeRequests] = React.useState<MergeRequestItem[]>([]);
  const [tasks, setTasks] = React.useState<TaskItem[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [listError, setListError] = React.useState<string | null>(null);
  const [syncAt, setSyncAt] = React.useState<string | null>(null);

  const loadConfigs = React.useCallback(async () => {
    if (!productId) return [];
    const nextConfigs = await fetchConfigs(read, productId);
    setConfigs(nextConfigs);
    onConfigsLoaded(nextConfigs);
    setConfigError(false);
    return nextConfigs;
  }, [productId, read, onConfigsLoaded]);

  const loadTasks = React.useCallback(async () => {
    if (!productId) return;
    try {
      setTasks(await fetchTasksForProduct(productId));
    } catch {
      setTasks([]);
    }
  }, [productId]);

  const loadMergeRequests = React.useCallback(
    async (preferredSelection?: MergeRequestRef) => {
      if (!productId) return;
      setLoading(true);
      try {
        const items = await fetchMergeRequests(read, productId);
        setMergeRequests(items);
        setListError(null);
        setSyncAt(new Date().toISOString());
        // Keep the user's repository scope; do not silently select the first repository.
        setSelectedMergeRequest(current => {
          const wanted = preferredSelection ?? current;
          if (!wanted) return null;
          return items.find(item => item.configId === wanted.configId && item.iid === wanted.iid) ?? null;
        });
      } catch (error: unknown) {
        if (isAccessDenied(error)) {
          setMergeRequests([]);
          setSelectedMergeRequest(null);
          setTasks([]);
          setSyncAt(null);
        }
        if (isAbortError(error)) return;
        setListError(gitLabErrorMessage(error, locale, translate(locale, 'gitlabWorkspace.unavailable')));
      } finally {
        setLoading(false);
      }
    },
    [productId, locale, read, setSelectedMergeRequest],
  );

  return {
    configs,
    configError,
    mergeRequests,
    tasks,
    loading,
    listError,
    syncAt,
    loadConfigs,
    loadTasks,
    loadMergeRequests,
    setConfigError,
  };
}

type UseWorkspaceBootstrapOptions = Pick<
  ReturnType<typeof useGitLabWorkspaceData>,
  'loadConfigs' | 'loadTasks' | 'loadMergeRequests' | 'setConfigError'
> & {
  productId: number | null;
  locale: Locale;
  navigate: ReturnType<typeof useNavigate>;
};

export function useWorkspaceBootstrap({
  productId,
  locale,
  navigate,
  loadConfigs,
  loadTasks,
  loadMergeRequests,
  setConfigError,
}: UseWorkspaceBootstrapOptions) {
  React.useEffect(() => {
    if (!productId) return;
    let cancelled = false;
    async function bootstrap() {
      try {
        const [configs] = await Promise.all([loadConfigs(), loadTasks()]);
        if (!cancelled && configs.length > 0) await loadMergeRequests();
      } catch (error: unknown) {
        if (!cancelled && !isAbortError(error)) setConfigError(true);
      }
    }
    void bootstrap();
    return () => {
      cancelled = true;
    };
    // `navigate` gets a new identity on every path change, so moving between GitLab pages refreshes the lists.
  }, [productId, locale, navigate, loadConfigs, loadTasks, loadMergeRequests, setConfigError]);
}
