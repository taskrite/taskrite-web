import React from 'react';
import { translate, type Locale } from '@/i18n';
import { isAbortError } from '@/lib/api/errorShape';
import { fetchBranches, type CoalescedRead } from '../api/gitLabApi';
import { gitLabErrorMessage } from '../utils/workspaceModel';
import type { GitLabBranch } from '../types';
import type { MergeRequestDraft } from './useMergeRequestDraft';

type UseRepositoryBranchesOptions = {
  productId: number | null;
  locale: Locale;
  read: CoalescedRead;
  /** Repository chosen in the creation form; 0 when there is none. */
  configId: number;
  /** Whether the creation form is open. */
  enabled: boolean;
  setDraft: React.Dispatch<React.SetStateAction<MergeRequestDraft>>;
};

/** Drops branch choices that the repository no longer has. */
function reconcileDraft(draft: MergeRequestDraft, configId: number, branches: GitLabBranch[]): MergeRequestDraft {
  if (Number(draft.configId) !== configId) return draft;
  const exists = (name: string) => branches.some(branch => branch.name === name);
  return {
    ...draft,
    sourceBranch: exists(draft.sourceBranch) ? draft.sourceBranch : '',
    targetBranch: exists(draft.targetBranch)
      ? draft.targetBranch
      : branches.find(branch => branch.isDefault)?.name || '',
  };
}

/** Branch options of the repository that is selected in the creation form. */
export function useRepositoryBranches({
  productId,
  locale,
  read,
  configId,
  enabled,
  setDraft,
}: UseRepositoryBranchesOptions) {
  const [branchesByConfig, setBranchesByConfig] = React.useState<Partial<Record<number, GitLabBranch[]>>>({});
  const [errorByConfig, setErrorByConfig] = React.useState<Partial<Record<number, string>>>({});
  const [loading, setLoading] = React.useState(false);
  const latestRequest = React.useRef(0);

  const load = async () => {
    if (!productId || !configId) return;

    const request = ++latestRequest.current;
    const isCurrent = () => request === latestRequest.current;
    setLoading(true);
    setErrorByConfig(previous => ({ ...previous, [configId]: undefined }));
    try {
      const branches = await fetchBranches(read, productId, configId);
      if (!isCurrent()) return;
      setBranchesByConfig(previous => ({ ...previous, [configId]: branches }));
      setDraft(previous => reconcileDraft(previous, configId, branches));
    } catch (error: unknown) {
      if (!isCurrent() || isAbortError(error)) return;
      const message = gitLabErrorMessage(error, locale, translate(locale, 'ui.gitLabWorkspace.branchesCouldNotLoaded'));
      setErrorByConfig(previous => ({ ...previous, [configId]: message }));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  };

  const loadRef = React.useRef(load);
  loadRef.current = load;
  React.useEffect(() => {
    if (!enabled || !configId) return;
    // Each creation entry/repository switch must reconcile with GitLab, including
    // an earlier cached empty result. Cache updates must not retrigger this effect.
    void loadRef.current();
  }, [enabled, configId]);

  return {
    branches: branchesByConfig[configId] ?? [],
    /** GitLab answered and the repository has no branches, as opposed to "not loaded yet". */
    isEmpty: !loading && branchesByConfig[configId]?.length === 0,
    loading,
    error: errorByConfig[configId],
    reload: load,
  };
}
