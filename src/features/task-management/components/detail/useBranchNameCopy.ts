import React from 'react';
import type { Task } from '../../types';
import { suggestTaskBranchName } from '../../utils/git/branchNaming';

const FEEDBACK_MS = 2500;

export type BranchCopyFeedback = { state: 'copied' | 'failed'; name: string };

/** Copies the task's linked branch, or a name suggested from its key and title. Feedback stays on the button. */
export function useBranchNameCopy(task: Task) {
  const [branchCopy, setBranchCopy] = React.useState<BranchCopyFeedback | null>(null);
  React.useEffect(() => {
    setBranchCopy(null);
  }, [task.id]);
  React.useEffect(() => {
    if (!branchCopy) return;
    const timer = window.setTimeout(() => setBranchCopy(null), FEEDBACK_MS);
    return () => window.clearTimeout(timer);
  }, [branchCopy]);
  const copyBranchName = React.useCallback(async () => {
    const name = task.branchName?.trim() || suggestTaskBranchName(task);
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard_unavailable');
      await navigator.clipboard.writeText(name);
      setBranchCopy({ state: 'copied', name });
    } catch {
      setBranchCopy({ state: 'failed', name });
    }
  }, [task]);
  return { branchCopy, copyBranchName };
}
