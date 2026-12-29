import React from 'react';
import { useAuth } from '@/context/AuthContext';
import { useProduct } from '@/context/ProductContext';
import { useWorkspaceExperience } from '@/context/WorkspaceExperienceContext';
import { fetchOnboardingProgress, type SprintSetup } from '../api/onboardingApi';
import { readGuideState } from '../utils/guideState';
import type { OnboardingFacts } from '../utils/onboardingFacts';

type UseOnboardingProgressOptions = {
  storageKey: string;
  open: boolean;
  canCreateTask: boolean;
  canInvite: boolean;
};

/** Progress of the open guide. `facts` is null until it is known. */
export function useOnboardingProgress({ storageKey, open, canCreateTask, canInvite }: UseOnboardingProgressOptions) {
  const { currentProductId, isLoading, loadError } = useProduct();
  const userId = useAuth().user?.userId;
  const { authorizationStatus } = useWorkspaceExperience();
  const [facts, setFacts] = React.useState<OnboardingFacts | null>(null);
  const [sprintSetup, setSprintSetup] = React.useState<SprintSetup | null>(null);
  const [failed, setFailed] = React.useState(false);
  const [attempt, setAttempt] = React.useState(0);

  React.useEffect(() => {
    setFacts(null);
    setSprintSetup(null);
    setFailed(false);
  }, [storageKey]);

  React.useEffect(() => {
    // `open` still belongs to the previous product in the first pass after a switch, so storage is asked as well.
    if (!open || readGuideState(storageKey) !== 'open') return;
    if (!currentProductId || userId === undefined || isLoading || loadError) return;
    if (authorizationStatus !== 'authorized' || (!canCreateTask && !canInvite)) return;
    let cancelled = false;
    setFacts(null);
    setFailed(false);
    fetchOnboardingProgress(currentProductId, userId)
      .then(progress => {
        if (cancelled) return;
        setSprintSetup(progress.sprintSetup);
        setFacts(progress.facts);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [
    open,
    storageKey,
    currentProductId,
    userId,
    isLoading,
    loadError,
    authorizationStatus,
    canCreateTask,
    canInvite,
    attempt,
  ]);

  return { facts, sprintSetup, failed, refresh: () => setAttempt(value => value + 1) };
}
