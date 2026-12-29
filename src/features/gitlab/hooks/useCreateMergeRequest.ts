import React from 'react';
import { translate } from '@/i18n';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import type { useAsyncScope } from '@/hooks/useAsyncScope';
import { assertOk, postMergeRequest } from '../api/gitLabApi';
import { gitLabErrorMessage } from '../utils/workspaceModel';
import type { MergeRequestItem } from '../types';
import type { MergeRequestDraft } from './useMergeRequestDraft';

type UseCreateMergeRequestOptions = {
  productId: number | null;
  canCreate: boolean;
  routeScope: ReturnType<typeof useAsyncScope>;
  /** Called while the form still owns the request; the submit counts as running until it settles. */
  onCreated: (created: Pick<MergeRequestItem, 'configId' | 'iid'>) => Promise<void>;
};

/** Translation key of the first reason why the draft cannot be submitted. */
function findDraftProblem(draft: MergeRequestDraft) {
  const required = [draft.configId, draft.sourceBranch, draft.targetBranch, draft.title, draft.description];
  if (required.some(value => !value.trim())) return 'ui.gitLabWorkspace.projectSourceBranchTarget';
  if (draft.sourceBranch.trim() === draft.targetBranch.trim()) return 'gitlabWorkspace.text210';
  return null;
}

export function useCreateMergeRequest({ productId, canCreate, routeScope, onCreated }: UseCreateMergeRequestOptions) {
  const { locale } = useI18n();
  const { addNotification } = useNotification();
  const [saving, setSaving] = React.useState(false);
  // `saving` only changes with the next render; the ref also stops a second click before that.
  const submitLock = React.useRef(false);

  const submit = async (draft: MergeRequestDraft) => {
    if (!productId || submitLock.current) return;
    const problem = canCreate ? findDraftProblem(draft) : 'gitlabWorkspace.text209';
    if (problem) {
      addNotification(translate(locale, problem), 'warning');
      return;
    }

    const ownsForm = routeScope.capture();
    submitLock.current = true;
    setSaving(true);
    try {
      const response = await postMergeRequest(productId, {
        configId: Number(draft.configId),
        sourceBranch: draft.sourceBranch.trim(),
        targetBranch: draft.targetBranch.trim(),
        title: draft.title.trim(),
        description: draft.description.trim(),
        removeSourceBranch: draft.removeSourceBranch,
      });
      const created = await response.json().catch(() => ({}));
      if (!ownsForm()) return;
      assertOk(response);
      addNotification(translate(locale, 'ui.gitLabWorkspace.mergeRequestCreated'), 'success');
      await onCreated(created);
    } catch (error: unknown) {
      if (!ownsForm()) return;
      const fallback = translate(locale, 'ui.gitLabWorkspace.mergeRequestCouldNot2');
      addNotification(gitLabErrorMessage(error, locale, fallback), 'error');
    } finally {
      submitLock.current = false;
      setSaving(false);
    }
  };

  return { saving, submit };
}
