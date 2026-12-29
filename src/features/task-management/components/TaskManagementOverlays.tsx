import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import type { CompleteSprintOptions } from '@/features/task-backlog/api/sprintPlanningApi';
import { translate } from '@/i18n';
import type { SprintItem } from '../api/taskData';
import { calculateHours } from '../utils/taskDisplay';
import { TaskColumnDialogs, type TaskColumnDialogsProps } from './board/TaskColumnDialogs';
import { TaskDetailOverlay, type TaskDetailOverlayProps } from './detail/TaskDetailOverlay';
import TaskEditorModal, { type TaskEditorModalProps } from './editor/TaskEditorModal';
import { TaskBranchDialogs, type TaskBranchDialogsProps } from './git/TaskBranchDialogs';
import type { SprintFormState } from './sprints/PlanSprintForm';
import SprintRolloverModal from './sprints/SprintRolloverModal';
import TimeEntryModal from './time-tracking/TimeEntryModal';

type SprintDialogProps = {
  showSprintModal: boolean;
  setShowSprintModal: (open: boolean) => void;
  sprintForm: SprintFormState;
  setSprintForm: (form: SprintFormState) => void;
  creatingSprint: boolean;
  sprintRolloverOpenItemsCount: number;
  handleCreateSprint: () => void;
  handleFinishSprint: (options: CompleteSprintOptions) => Promise<void>;
};

type TaskEditorDialogProps = Pick<
  TaskEditorModalProps,
  | 'editingTask'
  | 'formData'
  | 'recommendedAssignees'
  | 'selectedAssigneeWorkload'
  | 'selectedAssigneeRank'
  | 'suggestedAssigneeGap'
  | 'leastBusyAssignee'
  | 'projectUsers'
> & {
  showModal: boolean;
  selectedTaskColumnOption: TaskEditorModalProps['selectedColumn'];
  activeTaskStoryPoint: TaskEditorModalProps['activeStoryPoint'];
  isTaskFormReady: boolean;
  taskSaveInFlight: boolean;
  createAnotherTask: boolean;
  setCreateAnotherTask: TaskEditorModalProps['onCreateAnotherChange'];
  quickCreateErrors: TaskEditorModalProps['validationErrors'];
  setFormData: TaskEditorModalProps['onFormDataChange'];
  handleCloseModal: () => void;
  handleSaveTask: () => void;
};

type DeleteDialogProps = {
  pendingTaskDelete: { id: number; title: string } | null;
  setPendingTaskDelete: (task: { id: number; title: string } | null) => void;
  handleDeleteTask: (id: number) => Promise<void>;
  /** The detail lies over another page. */
  embeddedMode: boolean;
};

type TimeEntryDialogProps = {
  showTimeEntryModal: boolean;
  resetTimeEntryForm: () => void;
  handleAddTimeEntry: () => void;
};

export type TaskManagementOverlaysProps = TaskDetailOverlayProps &
  TaskBranchDialogsProps &
  TaskColumnDialogsProps &
  SprintDialogProps &
  TaskEditorDialogProps &
  DeleteDialogProps &
  TimeEntryDialogProps & {
    currentSprint: SprintItem | null;
    /** Newest first. */
    sortedSprints: SprintItem[];
  };

/** Every dialog and drawer above the board: task detail, branch, sprint, task editor, column and time entry. */
export default function TaskManagementOverlays(props: TaskManagementOverlaysProps) {
  const {
    currentProduct,
    columns,
    theme,
    locale,
    canLinkTaskBranch,
    t,
    formatTime,
    parsePickerDate,
    formatPickerDate,
    editDetailAreaRef,
    loadingTimeEntries,
    setShowTimeEntryModal,
    showSprintModal,
    sprintForm,
    creatingSprint,
    sprintRolloverOpenItemsCount,
    setShowSprintModal,
    setSprintForm,
    handleCreateSprint,
    handleFinishSprint,
    showModal,
    editingTask,
    formData,
    selectedTaskColumnOption,
    sortedSprints,
    taskSaveInFlight,
    createAnotherTask,
    setCreateAnotherTask,
    quickCreateErrors,
    currentSprint,
    projectUsers,
    recommendedAssignees,
    selectedAssigneeWorkload,
    selectedAssigneeRank,
    suggestedAssigneeGap,
    leastBusyAssignee,
    activeTaskStoryPoint,
    isTaskFormReady,
    handleCloseModal,
    handleSaveTask,
    setFormData,
    pendingTaskDelete,
    setPendingTaskDelete,
    handleDeleteTask,
    showTimeEntryModal,
    timeEntryForm,
    setTimeEntryForm,
    resetTimeEntryForm,
    handleAddTimeEntry,
    embeddedMode,
  } = props;

  return (
    <>
      <TaskDetailOverlay {...props} />
      {canLinkTaskBranch && <TaskBranchDialogs {...props} />}

      {showSprintModal && (
        <SprintRolloverModal
          sprintForm={sprintForm}
          creatingSprint={creatingSprint}
          openItemsCount={sprintRolloverOpenItemsCount}
          hasCurrentSprint={Boolean(currentSprint)}
          locale={locale}
          productName={currentProduct}
          currentSprint={currentSprint}
          sprints={sortedSprints}
          columns={columns}
          onCompleteSprint={handleFinishSprint}
          onClose={() => setShowSprintModal(false)}
          onSprintFormChange={setSprintForm}
          onCreateSprint={handleCreateSprint}
        />
      )}

      {showModal && (
        <TaskEditorModal
          projectName={currentProduct}
          editingTask={editingTask}
          formData={formData}
          columns={columns}
          selectedColumn={selectedTaskColumnOption}
          currentSprint={currentSprint}
          sprints={sortedSprints}
          visibleAssignees={projectUsers}
          projectUsers={projectUsers}
          recommendedAssignees={recommendedAssignees}
          selectedAssigneeWorkload={selectedAssigneeWorkload}
          selectedAssigneeRank={selectedAssigneeRank}
          suggestedAssigneeGap={suggestedAssigneeGap}
          leastBusyAssignee={leastBusyAssignee}
          activeStoryPoint={activeTaskStoryPoint}
          isFormReady={isTaskFormReady}
          isSaving={taskSaveInFlight}
          createAnother={createAnotherTask}
          validationErrors={quickCreateErrors}
          theme={theme}
          locale={locale}
          t={t}
          descriptionRef={editDetailAreaRef}
          parsePickerDate={parsePickerDate}
          formatPickerDate={formatPickerDate}
          onClose={handleCloseModal}
          onSave={handleSaveTask}
          onCreateAnotherChange={setCreateAnotherTask}
          onFormDataChange={setFormData}
        />
      )}
      <TaskColumnDialogs {...props} />
      {pendingTaskDelete && (
        <ConfirmationDialog
          open
          theme={theme === 'dark' ? 'dark' : 'light'}
          title={t('taskManagement.deleteTaskTitle')}
          // Same confirmation as calendar events and todos; deletion keeps a short undo window on the board.
          // Over another page the delete runs at once (no undo toast), so the dialog must not promise one.
          description={translate(
            locale,
            embeddedMode
              ? 'ui.taskCommentsPanel.deleteTaskDescriptionNow'
              : 'ui.taskCommentsPanel.deleteTaskDescription',
          )}
          objectName={pendingTaskDelete.title}
          confirmLabel={t('taskManagement.delete')}
          onCancel={() => setPendingTaskDelete(null)}
          onConfirm={async () => {
            await handleDeleteTask(pendingTaskDelete.id);
          }}
        />
      )}
      {showTimeEntryModal && (
        <TimeEntryModal
          form={timeEntryForm}
          loading={loadingTimeEntries}
          theme={theme}
          locale={locale}
          t={t}
          formatTime={formatTime}
          calculateHours={calculateHours}
          onChange={setTimeEntryForm}
          onClose={() => {
            resetTimeEntryForm();
            setShowTimeEntryModal(false);
          }}
          onSave={handleAddTimeEntry}
        />
      )}
    </>
  );
}
