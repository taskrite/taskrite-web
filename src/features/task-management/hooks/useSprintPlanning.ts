import { useCallback, useState } from 'react';
import type { QueryClient } from '@tanstack/react-query';
import type { CompleteSprintOptions } from '@/features/task-backlog/api/sprintPlanningApi';
import { getSprintEndDate } from '@/features/task-backlog/utils/sprintPlanningModel';
import { translate } from '@/i18n';
import { completeSprint, createSprint } from '../api/taskApi';
import type { SprintItem } from '../api/taskData';
import { taskQueryKeys } from '../api/taskQueries';
import type { SprintFormState } from '../components/sprints/PlanSprintForm';
import { formatPickerDate } from '../utils/taskDisplay';
import type { TaskFeedback } from './useTaskFeedback';

const DEFAULT_SPRINT_WEEKS = 2;

const emptySprintForm = (): SprintFormState => ({
  name: '',
  goal: '',
  startDate: formatPickerDate(new Date()),
  durationWeeks: DEFAULT_SPRINT_WEEKS,
  endDate: '',
  capacityPoints: '',
});

type SprintPlanningOptions = {
  currentProductId: number | null;
  currentSprint: SprintItem | null;
  loadTasks: () => Promise<void>;
  loadSprints: () => Promise<void>;
  queryClient: QueryClient;
  feedback: TaskFeedback;
};

/** The sprint dialog of the board: plans the next sprint and finishes the active one. */
export function useSprintPlanning({
  currentProductId,
  currentSprint,
  loadTasks,
  loadSprints,
  queryClient,
  feedback: { addNotification, locale, notifyModalSuccess, reportError },
}: SprintPlanningOptions) {
  const [showSprintModal, setShowSprintModal] = useState(false);
  const [creatingSprint, setCreatingSprint] = useState(false);
  const [sprintForm, setSprintForm] = useState(emptySprintForm);
  const closeSprintModal = useCallback(() => setShowSprintModal(false), []);
  const reloadBoard = () => Promise.all([loadSprints(), loadTasks()]);

  const handleCreateSprint = async () => {
    if (!currentProductId || !sprintForm.name.trim()) {
      addNotification(translate(locale, 'ui.taskManagement.sprintNameRequired'), 'warning');
      return;
    }
    const isCustomLength = sprintForm.durationWeeks === 'custom';
    if (isCustomLength && !sprintForm.endDate) {
      addNotification(translate(locale, 'auto.taskBacklogPlanner_customEndDateRequired'), 'warning');
      return;
    }

    try {
      setCreatingSprint(true);
      const capacityPoints = sprintForm.capacityPoints.trim() ? Number(sprintForm.capacityPoints) : null;
      const startDate = sprintForm.startDate || formatPickerDate(new Date());
      await createSprint({
        productId: currentProductId,
        name: sprintForm.name.trim(),
        goal: sprintForm.goal.trim() || undefined,
        startDate,
        durationWeeks: sprintForm.durationWeeks === 'custom' ? null : sprintForm.durationWeeks,
        endDate: getSprintEndDate(startDate, sprintForm.durationWeeks, sprintForm.endDate),
        capacityPoints: Number.isFinite(capacityPoints) ? capacityPoints : null,
      });

      notifyModalSuccess('Sprint planlandı.', 'Sprint planned.');
      closeSprintModal();
      setSprintForm(emptySprintForm());
      void queryClient.invalidateQueries({ queryKey: taskQueryKeys.sprints(currentProductId) });
      await reloadBoard();
    } catch (error: unknown) {
      console.error('Sprint create error:', error);
      reportError(error);
    } finally {
      setCreatingSprint(false);
    }
  };

  /** Finishes the active sprint from the sprint management dialog; rejects so the dialog can show the reason. */
  const handleFinishSprint = async (options: CompleteSprintOptions) => {
    if (!currentSprint) return;
    await completeSprint(currentSprint.id, options);
    closeSprintModal();
    addNotification(translate(locale, 'auto.taskBacklogPlanner_sprintCompleted'), 'success');
    await queryClient.invalidateQueries({ queryKey: taskQueryKeys.sprints(currentProductId) });
    await reloadBoard();
  };

  return {
    showSprintModal,
    setShowSprintModal,
    closeSprintModal,
    sprintForm,
    setSprintForm,
    creatingSprint,
    handleCreateSprint,
    handleFinishSprint,
  };
}
