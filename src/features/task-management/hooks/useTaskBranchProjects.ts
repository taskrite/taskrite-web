import { useCallback, useEffect, useMemo, useState } from 'react';
import { useProductGitLabConfigsQuery } from '@/features/task-management';
import type { GitLabIntegrationConfig } from '../types';
import { branchGitLabConfigs, getGitLabConfigKey, selectGitLabConfigKey } from '../utils/git/gitLabConfig';

const NO_CONFIGS: GitLabIntegrationConfig[] = [];

/** The product's connected GitLab projects a task branch can be created in, and the one that is picked. */
export function useTaskBranchProjects(scope: string, currentProductId: number | null, signedIn: boolean) {
  // The query is keyed by product and the cache is cleared on user change, so loaded data is always in scope.
  const { data: loadedConfigs } = useProductGitLabConfigsQuery(signedIn ? currentProductId : null);
  const [selectedGitLabProjectKey, setSelectedGitLabProjectKey] = useState('');
  const gitLabConfigs = useMemo(
    () => (loadedConfigs ? branchGitLabConfigs(loadedConfigs, currentProductId) : NO_CONFIGS),
    [loadedConfigs, currentProductId],
  );

  // A new user or project starts without a selected GitLab project; loaded configs then pick the default.
  useEffect(() => {
    setSelectedGitLabProjectKey('');
  }, [scope]);
  useEffect(() => {
    if (!loadedConfigs) return;
    setSelectedGitLabProjectKey(current => selectGitLabConfigKey(gitLabConfigs, current));
  }, [loadedConfigs, gitLabConfigs]);

  const primeProjectSelection = useCallback(() => {
    setSelectedGitLabProjectKey(current => selectGitLabConfigKey(gitLabConfigs, current));
  }, [gitLabConfigs]);
  /** Forgets a picked project that is not connected any more. */
  const dropStaleProjectSelection = useCallback(() => {
    setSelectedGitLabProjectKey(current =>
      gitLabConfigs.some(config => getGitLabConfigKey(config) === current) ? current : '',
    );
  }, [gitLabConfigs]);

  return {
    gitLabConfigs,
    canLinkTaskBranch: gitLabConfigs.length > 0,
    selectedGitLabConfig: useMemo(
      () => gitLabConfigs.find(config => getGitLabConfigKey(config) === selectedGitLabProjectKey) ?? null,
      [gitLabConfigs, selectedGitLabProjectKey],
    ),
    selectedGitLabProjectKey,
    setSelectedGitLabProjectKey,
    primeProjectSelection,
    dropStaleProjectSelection,
  };
}
