import React from 'react';
import { useAppDialog } from '@/context/AppDialogContext';
import { useI18n } from '@/context/LanguageContext';
import {
  activateSprint,
  completeSprint,
  fetchAllSprintsForProduct,
  type SprintItem,
  type TaskItem,
} from '@/features/task-management';
import { updateSprintNotes } from '@/features/task-management/api/taskPlanningApi';
import { translate } from '@/i18n';
import { loadSprintTasks } from '../api/loadSprintTasks';
import type { CompleteSprintOptions } from '../api/sprintPlanningApi';
import type { SprintCloseNotes } from '../components/CompleteSprintDialog';
import { createSprintText } from '../utils/backlogText';
import { describeSprintStart, sprintStartWarnings } from '../utils/sprintStartCheck';
import { useBacklogNotifications } from './useBacklogNotifications';
import type { LoadBacklogSprints } from './useBacklogSprints';
import type { ProductScope } from './useProductScope';

/** Starting a sprint, and completing it through the completion dialog. */
export function useSprintLifecycle({
  productId,
  productScope,
  activeSprint,
  saving,
  setSaving,
  loadSprints,
  refreshTasks,
}: {
  productId: number | null;
  productScope: ProductScope;
  activeSprint: SprintItem | null;
  saving: boolean;
  setSaving: (saving: boolean) => void;
  loadSprints: LoadBacklogSprints;
  refreshTasks: () => void;
}) {
  const { locale } = useI18n();
  const appDialog = useAppDialog(() => productId);
  const { notify, notifyError } = useBacklogNotifications();
  const [completingSprint, setCompletingSprint] = React.useState<SprintItem | null>(null);

  // Starting a sprint is not destructive, but the Scrum Master should see what is not ready before committing to it.
  const checkSprint = async (sprint: SprintItem) => {
    // Collapsed sections hold no loaded tasks, so read the sprint's full scope; warnings are skipped if it cannot load.
    let tasks: TaskItem[];
    try {
      tasks = await loadSprintTasks(sprint.productId, sprint.id, new AbortController().signal);
    } catch {
      return [];
    }
    return sprintStartWarnings(sprint, tasks, locale);
  };

  const startSprint = (sprint: SprintItem) =>
    appDialog.guard(async () => {
      const t = createSprintText(locale);
      const warnings = await checkSprint(sprint);
      const confirmed = await appDialog.confirm({
        title: t('startTitle'),
        description: describeSprintStart(sprint, activeSprint, warnings, locale),
        confirmText: t('startAction'),
        variant: 'normal',
      });
      if (!confirmed) return;
      try {
        setSaving(true);
        await activateSprint(sprint.id);
        notify(translate(locale, 'auto.taskBacklogPlanner_sprintStarted'), 'success');
        await loadSprints();
      } catch (err: unknown) {
        notifyError(err);
      } finally {
        setSaving(false);
      }
    }, undefined);

  const openCompletion = (sprint: SprintItem) => {
    if (!saving && sprint.status === 'active') setCompletingSprint(sprint);
  };

  /** The sprint is closed either way; a failed notes save only asks the user to add them from the sprint. */
  const saveCloseNotes = async (sprint: SprintItem, notes: SprintCloseNotes) => {
    try {
      await updateSprintNotes(sprint.id, notes);
    } catch {
      notify(translate(locale, 'taskPlanning.closeNotesFailed'), 'warning');
    }
  };

  /** The user chose this in the completion dialog; a failure here leaves the completed sprint as it is. */
  const startNextSprint = async (sprint: SprintItem) => {
    try {
      await activateSprint(sprint.id);
      notify(createSprintText(locale)('nextStarted', { name: sprint.name }), 'success');
    } catch (err: unknown) {
      notifyError(err);
    }
  };

  const confirmCompletion = async (
    options: CompleteSprintOptions,
    nextSprint?: SprintItem,
    notes?: SprintCloseNotes,
  ) => {
    if (!completingSprint || saving || !productScope.isCurrentProduct(completingSprint.productId)) return;
    const isCurrent = productScope.capture(completingSprint.productId);
    try {
      setSaving(true);
      await completeSprint(completingSprint.id, options);
      if (!isCurrent()) return;
      notify(translate(locale, 'auto.taskBacklogPlanner_sprintCompleted'), 'success');
      setCompletingSprint(null);
      if (notes) await saveCloseNotes(completingSprint, notes);
      if (nextSprint) await startNextSprint(nextSprint);
      await loadSprints(true);
      refreshTasks();
    } catch (err: unknown) {
      notifyError(err);
      throw err;
    } finally {
      setSaving(false);
    }
  };

  /** Someone else changed the sprint while its dialog was open: continue with the version the server has now. */
  const refreshCompletion = async () => {
    if (!productId || !completingSprint) return;
    const latest = (await fetchAllSprintsForProduct(productId)).find(sprint => sprint.id === completingSprint.id);
    if (!latest) throw new Error('Sprint not found');
    setCompletingSprint(latest);
    void loadSprints(true);
  };

  return {
    startSprint,
    completingSprint,
    openCompletion,
    closeCompletion: () => setCompletingSprint(null),
    confirmCompletion,
    refreshCompletion,
  };
}
