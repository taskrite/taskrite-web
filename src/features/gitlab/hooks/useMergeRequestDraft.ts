import React from 'react';
import type { GitLabConfig } from '../types';

export type MergeRequestDraft = {
  configId: string;
  sourceBranch: string;
  targetBranch: string;
  title: string;
  description: string;
  removeSourceBranch: boolean;
};

const FALLBACK_BRANCH = 'main';

const EMPTY_DRAFT: MergeRequestDraft = {
  configId: '',
  sourceBranch: '',
  targetBranch: '',
  title: '',
  description: '',
  removeSourceBranch: false,
};

/** Form values of a new merge request. They live as long as the page, so leaving the form keeps them. */
export function useMergeRequestDraft() {
  const [draft, setDraft] = React.useState(EMPTY_DRAFT);
  const [descriptionMode, setDescriptionMode] = React.useState<'write' | 'preview'>('write');

  const updateDraft = React.useCallback(
    (patch: Partial<MergeRequestDraft>) => setDraft(previous => ({ ...previous, ...patch })),
    [],
  );

  const resetDraft = React.useCallback((configs: GitLabConfig[]) => {
    const [first] = configs;
    setDraft({
      ...EMPTY_DRAFT,
      configId: first ? String(first.id) : '',
      targetBranch: first?.defaultBranch || FALLBACK_BRANCH,
    });
  }, []);

  /** Branches belong to one repository, so the previous choice cannot be kept. */
  const selectRepository = (configId: string, configs: GitLabConfig[]) =>
    updateDraft({
      configId,
      sourceBranch: '',
      targetBranch: configs.find(config => config.id === Number(configId))?.defaultBranch || FALLBACK_BRANCH,
    });

  return { draft, setDraft, updateDraft, resetDraft, selectRepository, descriptionMode, setDescriptionMode };
}
