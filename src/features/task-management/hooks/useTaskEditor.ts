import { useCallback, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { User } from '@/context/AuthContext';
import { translate, translateFor } from '@/i18n';
import { validationMessages } from '@/lib/api/apiErrors';
import { getSessionScopeVersion } from '@/lib/auth/sessionScope';
import { createTask, getTaskDetail } from '../api/taskApi';
import type { SprintItem } from '../api/taskData';
import type { ProductColumn, Task } from '../types';
import {
  buildQuickCreateInitialForm,
  hasQuickCreateValidationErrors,
  resetQuickCreateAfterSuccess,
  validateQuickCreateTask,
  type QuickCreateValidationErrors,
} from '../utils/editor/quickCreateTask';
import { expectLocalTaskCreate } from '../utils/realtime/localTaskEchoes';
import {
  buildTaskCreatePayload,
  buildTaskEditPayload,
  draftSprintIds,
  hasUnsavedTaskDraft,
} from './lib/taskEditorDraft';
import { isScopeExpired } from './lib/taskScope';
import { toWorkspaceTask } from './lib/workspaceTask';
import type { AppDialog } from './lib/workspaceTypes';
import { useTaskCreateIntent } from './useTaskCreateIntent';
import type { TaskFeedback } from './useTaskFeedback';
import type { TaskMutations } from './useTaskMutations';
import type { TaskWorkspaceState } from './useTaskWorkspaceState';

type TaskEditorOptions = {
  currentProductId: number | null;
  user: User | null;
  columns: ProductColumn[];
  currentSprint: SprintItem | null;
  sortedSprints: SprintItem[];
  /** The board and its sprints are loaded, so a "new task" link can be answered. */
  ready: boolean;
  workspace: Pick<
    TaskWorkspaceState,
    'editingTask' | 'setEditingTask' | 'formData' | 'setFormData' | 'setEditDetailTab' | 'deletedTaskIdsRef'
  >;
  updateTask: TaskMutations['updateTask'];
  loadTasks: () => Promise<void>;
  openSprint: () => void;
  appDialog: AppDialog;
  feedback: TaskFeedback;
};

/** The task dialog: opens a new draft or a task to edit, guards unsaved work and saves. */
export function useTaskEditor({
  currentProductId,
  user,
  columns,
  currentSprint,
  sortedSprints,
  ready,
  workspace: { editingTask, setEditingTask, formData, setFormData, setEditDetailTab, deletedTaskIdsRef },
  updateTask,
  loadTasks,
  openSprint,
  appDialog,
  feedback: { addNotification, locale, notifyModalSuccess, reportError },
}: TaskEditorOptions) {
  const location = useLocation();
  const navigate = useNavigate();
  const [showModal, setShowModal] = useState(false);
  const [backlogCreation, setBacklogCreation] = useState(false);
  const [createAnotherTask, setCreateAnotherTask] = useState(false);
  const [quickCreateErrors, setQuickCreateErrors] = useState<QuickCreateValidationErrors>({});
  const [taskSaveInFlight, setTaskSaveInFlight] = useState(false);
  const taskSaveLock = useRef(false);
  const initialTaskDraftRef = useRef<Partial<Task>>({});
  const isTurkish = locale.startsWith('tr');

  /** The full task behind a board summary; null when it is gone, moved away or could not be loaded. */
  const loadFullTask = async (task: Task): Promise<Task | null> => {
    const epoch = getSessionScopeVersion();
    try {
      const detail = await getTaskDetail(task.id);
      const isStillHere =
        epoch === getSessionScopeVersion() &&
        !deletedTaskIdsRef.current.has(task.id) &&
        Number(detail.productId) === Number(currentProductId);
      return isStillHere ? { ...toWorkspaceTask(detail), summaryOnly: false } : null;
    } catch (error) {
      reportError(error);
      return null;
    }
  };

  const startDraft = (draft: Partial<Task>) => {
    initialTaskDraftRef.current = draft;
    setFormData(draft);
  };

  const handleOpenModal = async (requestedTask?: Task, createInBacklog = false, preferredColumnId?: number) => {
    const task = requestedTask?.summaryOnly ? await loadFullTask(requestedTask) : requestedTask;
    if (task === null) return;

    setBacklogCreation(createInBacklog);
    setQuickCreateErrors({});
    setCreateAnotherTask(false);
    if (task) {
      setEditingTask(task);
      startDraft(task);
    } else {
      if (!currentSprint && !createInBacklog) {
        addNotification(translate(locale, 'ui.taskManagement.startCurrentSprintBefore'), 'warning');
        openSprint();
        return;
      }

      setEditingTask(null);
      const sprint = createInBacklog ? null : currentSprint;
      startDraft(buildQuickCreateInitialForm(columns, sprint, preferredColumnId, locale));
    }
    setEditDetailTab('edit');
    setShowModal(true);
  };

  useTaskCreateIntent({
    search: location.search,
    pathname: location.pathname,
    state: location.state,
    ready,
    productId: currentProductId,
    formOpen: showModal,
    hasSprint: Boolean(currentSprint),
    navigate,
    onOpen: (backlog, draft) => {
      void handleOpenModal(undefined, backlog);
      // Prefill only the visible fields; the untouched initial draft keeps the unsaved-changes guard working.
      if (draft) setFormData(previous => ({ ...previous, title: draft.title, description: draft.description }));
    },
    // The editor explains the backlog fallback next to its Sprint field; a toast here covered the modal's buttons.
    onNoSprint: () => undefined,
  });

  const handleCloseModal = useCallback(
    () =>
      appDialog.guard(async () => {
        if (taskSaveLock.current) return;
        if (hasUnsavedTaskDraft(formData, initialTaskDraftRef.current)) {
          const confirmed = await appDialog.confirm({
            description: translateFor(isTurkish, 'ui.taskManagement.discardUnsavedTaskDraft'),
            variant: 'danger',
          });
          if (!confirmed) return;
        }

        setShowModal(false);
        setEditingTask(null);
        setQuickCreateErrors({});
      }, undefined),
    [appDialog, formData, isTurkish, setEditingTask],
  );

  const validateDraft = () =>
    validateQuickCreateTask(formData, columns, sortedSprints, {
      titleRequired: translateFor(isTurkish, 'ui.taskManagement.titleRequired2'),
      columnRequired: translateFor(isTurkish, 'ui.taskManagement.chooseValidColumn'),
      sprintInvalid: translateFor(isTurkish, 'ui.taskManagement.chooseValidSprint'),
      storyPointsInvalid: translateFor(isTurkish, 'ui.taskManagement.storyPointsInvalid'),
      dueDateInvalid: translateFor(isTurkish, 'ui.taskManagement.dueDateInvalid'),
    });

  const saveDraft = async (productId: number) => {
    const sprintIds = draftSprintIds(formData, backlogCreation ? null : currentSprint?.id);
    if (editingTask) {
      await updateTask(editingTask.id, buildTaskEditPayload(formData, editingTask, productId, sprintIds));
      return;
    }
    expectLocalTaskCreate(formData.title || '');
    await createTask(buildTaskCreatePayload(formData, productId, sprintIds));
  };

  const finishSave = () => {
    if (editingTask) notifyModalSuccess('Görev güncellendi.', 'Task updated successfully.');
    else notifyModalSuccess('Görev oluşturuldu.', 'Task created successfully.');
    setQuickCreateErrors({});

    if (!editingTask && createAnotherTask) {
      startDraft(resetQuickCreateAfterSuccess(formData, backlogCreation ? null : currentSprint, locale));
      return;
    }
    setShowModal(false);
    setEditingTask(null);
  };

  const handleSaveTask = async () => {
    if (taskSaveLock.current) return;

    const validationErrors = validateDraft();
    setQuickCreateErrors(validationErrors);
    if (hasQuickCreateValidationErrors(validationErrors)) {
      addNotification(translateFor(isTurkish, 'ui.taskManagement.pleaseReviewTaskFields'), 'warning');
      return;
    }
    if (!currentProductId || !user) {
      addNotification(translateFor(isTurkish, 'ui.taskManagement.userProjectContextMissing'), 'warning');
      return;
    }
    if (!editingTask && !currentSprint && !backlogCreation) {
      addNotification(translate(locale, 'ui.taskManagement.startCurrentSprintBefore'), 'warning');
      openSprint();
      return;
    }

    taskSaveLock.current = true;
    setTaskSaveInFlight(true);
    try {
      await saveDraft(currentProductId);
      await loadTasks();
      finishSave();
    } catch (error: unknown) {
      if (isScopeExpired(error)) return;
      console.error('Task save error:', error);
      setQuickCreateErrors(validationMessages(error, locale));
      reportError(error);
    } finally {
      taskSaveLock.current = false;
      setTaskSaveInFlight(false);
    }
  };

  return {
    showModal,
    backlogCreation,
    createAnotherTask,
    setCreateAnotherTask,
    quickCreateErrors,
    taskSaveInFlight,
    handleOpenModal,
    handleCloseModal,
    handleSaveTask,
  };
}
