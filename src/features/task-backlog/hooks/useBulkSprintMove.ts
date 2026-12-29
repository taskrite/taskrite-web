import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import type { TaskItem } from '@/features/task-management';
import type { SprintSection } from '../types';
import { formatBulkResult, runBulkSprintMoves, type BulkMoveProgress } from '../utils/bulkSprintMoves';
import { planSectionMove } from '../utils/planningAssignments';
import { useBacklogNotifications } from './useBacklogNotifications';
import type { AssignSprints } from './useTaskSprintAssignments';

export type SelectedTask = { task: TaskItem; section: SprintSection };

/** Moves several tasks to one section, one request each, and reports the actual outcome. */
export function useBulkSprintMove({
  saving,
  setSaving,
  assignSprints,
}: {
  saving: boolean;
  setSaving: (saving: boolean) => void;
  assignSprints: AssignSprints;
}) {
  const { locale } = useI18n();
  const { notify, notifyError } = useBacklogNotifications();
  const [progress, setProgress] = React.useState<BulkMoveProgress | null>(null);
  const runningRef = React.useRef(false);

  const moveTasks = async (
    selected: SelectedTask[],
    target: SprintSection,
    {
      onFinished,
      reload,
    }: {
      /** Receives the tasks that could not be moved, so they can stay selected. */
      onFinished: (failed: SelectedTask[]) => void;
      reload: () => Promise<void>;
    },
  ) => {
    if (runningRef.current || saving || target.status === 'completed' || selected.length === 0) return;
    runningRef.current = true;
    setSaving(true);
    try {
      const result = await runBulkSprintMoves(
        selected,
        async ({ task, section }) => {
          if (section.id !== target.id) await assignSprints(task, planSectionMove(task, section, target));
        },
        setProgress,
      );
      onFinished(result.failures.map(failure => failure.item));
      notify(formatBulkResult(result.progress, locale), result.progress.failed ? 'warning' : 'success');
      await reload();
    } catch (err: unknown) {
      notifyError(err);
    } finally {
      setSaving(false);
      runningRef.current = false;
      setProgress(null);
    }
  };

  return { progress, moveTasks };
}

export type MoveTasks = ReturnType<typeof useBulkSprintMove>['moveTasks'];
