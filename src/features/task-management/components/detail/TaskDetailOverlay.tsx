import React, { Suspense } from 'react';
import { lazyWithRecovery } from '@/lib/browser/lazyWithRecovery';
import type { CdnFile, CommitDiffModalState, Task } from '../../types';
import CdnFilePreviewModal from '../attachments/CdnFilePreviewModal';
import type { TimeEntryForm } from '../time-tracking/TimeEntryModal';
import type { TaskDetailDrawerProps } from './TaskDetailDrawer';
import TaskDetailPending from './TaskDetailPending';

const loadTaskDetailDrawer = () => import('./TaskDetailDrawer');
const TaskDetailDrawer = lazyWithRecovery(loadTaskDetailDrawer);

/** Drawer props that the page's hooks supply under their own name. */
type DrawerPropSources = {
  currentProduct?: TaskDetailDrawerProps['productName'];
  detailVariant?: TaskDetailDrawerProps['variant'];
  handleCloseTaskDetail: TaskDetailDrawerProps['onClose'];
  handleCopyTaskLink?: TaskDetailDrawerProps['onCopyTaskLink'];
  handleShareTaskInChat?: TaskDetailDrawerProps['onShareInChat'];
  handleToggleFocusMode?: TaskDetailDrawerProps['onToggleFocusMode'];
  handleOpenModal: TaskDetailDrawerProps['onOpenModal'];
  handleStartEditDescription: TaskDetailDrawerProps['onStartEditDescription'];
  handleCancelEditDescription: TaskDetailDrawerProps['onCancelEditDescription'];
  handleSaveDescription: TaskDetailDrawerProps['onSaveDescription'];
  setEditDetailText: TaskDetailDrawerProps['onEditDetailTextChange'];
  handleSaveTitle: TaskDetailDrawerProps['onSaveTitle'];
  handleSavePriority: TaskDetailDrawerProps['onSavePriority'];
  handleSaveColumnId: TaskDetailDrawerProps['onSaveColumnId'];
  setTaskNote: TaskDetailDrawerProps['onTaskNoteChange'];
  handleSaveTaskNote: TaskDetailDrawerProps['onSaveTaskNote'];
  handleStartEditAssignee: TaskDetailDrawerProps['onStartEditAssignee'];
  handleCancelEditAssignee: TaskDetailDrawerProps['onCancelEditAssignee'];
  handleSaveAssignee: TaskDetailDrawerProps['onSaveAssignee'];
  handleOpenBranchModalForDetail: TaskDetailDrawerProps['onOpenBranchModalForDetail'];
  handleSaveStoryPoints: TaskDetailDrawerProps['onSaveStoryPoints'];
  handleSavePlanning?: TaskDetailDrawerProps['onSavePlanning'];
  handleStartEditDueDate: TaskDetailDrawerProps['onStartEditDueDate'];
  handleCancelEditDueDate: TaskDetailDrawerProps['onCancelEditDueDate'];
  setTempDueDate: TaskDetailDrawerProps['onTempDueDateChange'];
  handleSaveDueDate: TaskDetailDrawerProps['onSaveDueDate'];
  handleSaveSprints: TaskDetailDrawerProps['onSaveSprints'];
  setNewSubTaskTitle: TaskDetailDrawerProps['onNewSubTaskTitleChange'];
  handleAddSubTask: TaskDetailDrawerProps['onAddSubTask'];
  handleToggleSubTask: TaskDetailDrawerProps['onToggleSubTask'];
  handleEditSubTask?: TaskDetailDrawerProps['onEditSubTask'];
  handleDeleteSubTask: TaskDetailDrawerProps['onDeleteSubTask'];
  setCommentText: TaskDetailDrawerProps['onCommentTextChange'];
  handleAddComment: TaskDetailDrawerProps['onAddComment'];
  handleDeleteComment: TaskDetailDrawerProps['onDeleteComment'];
  setCdnDragOver: TaskDetailDrawerProps['onCdnDragOverChange'];
  handleCdnUpload: TaskDetailDrawerProps['onCdnUpload'];
  handleDownloadCdnFile: TaskDetailDrawerProps['onCdnDownload'];
  handleCdnDelete: TaskDetailDrawerProps['onCdnDelete'];
  handleDeleteTimeEntry: TaskDetailDrawerProps['onDeleteTimeEntry'];
  fetchCommitDiff: TaskDetailDrawerProps['onShowCommitDiff'];
  focusCommitDiffFile: TaskDetailDrawerProps['onFocusCommitDiffFile'];
  setHistoryFilter: TaskDetailDrawerProps['onHistoryFilterChange'];
  setHistorySearch: TaskDetailDrawerProps['onHistorySearchChange'];
  fetchSubTasks: TaskDetailDrawerProps['onFetchSubTasks'];
  fetchCdnFiles: TaskDetailDrawerProps['onFetchCdnFiles'];
  fetchTaskCommits: TaskDetailDrawerProps['onFetchTaskCommits'];
  fetchTaskHistory: TaskDetailDrawerProps['onFetchTaskHistory'];
};

/** Drawer props that this component fills in; every other one is handed over under the same name. */
type FilledDrawerProp =
  | 'onAddComment'
  | 'onAddSubTask'
  | 'onCancelEditAssignee'
  | 'onCancelEditDescription'
  | 'onCancelEditDueDate'
  | 'onCdnDelete'
  | 'onCdnDownload'
  | 'onCdnDragOverChange'
  | 'onCdnPreview'
  | 'onCdnUpload'
  | 'onClose'
  | 'onCloseCommitDiff'
  | 'onCommentTextChange'
  | 'onCopyTaskLink'
  | 'onCreateTimeEntry'
  | 'onDeleteComment'
  | 'onDeleteSubTask'
  | 'onDeleteTask'
  | 'canDeleteOthersComments'
  | 'onDeleteTimeEntry'
  | 'onDuplicateTask'
  | 'onEditDetailTextChange'
  | 'onEditSubTask'
  | 'onFetchCdnFiles'
  | 'onFetchSubTasks'
  | 'onFetchTaskCommits'
  | 'onFetchTaskHistory'
  | 'onFocusCommitDiffFile'
  | 'onHistoryFilterChange'
  | 'onHistorySearchChange'
  | 'onNewSubTaskTitleChange'
  | 'onOpenBranchModalForDetail'
  | 'onOpenModal'
  | 'onSaveAssignee'
  | 'onSaveColumnId'
  | 'onSaveDescription'
  | 'onSaveDueDate'
  | 'onSavePlanning'
  | 'onSavePriority'
  | 'onSaveSprints'
  | 'onSaveStoryPoints'
  | 'onSaveTaskNote'
  | 'onSaveTimerEntry'
  | 'onSaveTitle'
  | 'onShareInChat'
  | 'onShowCommitDiff'
  | 'onStartEditAssignee'
  | 'onStartEditDescription'
  | 'onStartEditDueDate'
  | 'onTaskNoteChange'
  | 'onTempDueDateChange'
  | 'onToggleFocusMode'
  | 'onToggleHistoryGroup'
  | 'onToggleSubTask'
  | 'productName'
  | 'selectedTask'
  | 'variant';

export type TaskDetailOverlayProps = DrawerPropSources &
  Omit<TaskDetailDrawerProps, FilledDrawerProp> & {
    showTaskDetail: boolean;
    selectedTask: Task | null;
    /** Set when the full task behind a board summary could not be loaded. */
    summaryDetailError?: string | null;
    onRetrySummaryDetail?: () => void;
    canDeleteTasks: boolean;
    setPendingTaskDelete: (task: { id: number; title: string }) => void;
    handleDuplicateTask?: (task: Task) => unknown;
    timeEntryForm: TimeEntryForm;
    setTimeEntryForm: (form: TimeEntryForm) => void;
    setShowTimeEntryModal: (open: boolean) => void;
    setCommitDiffModal: (modal: CommitDiffModalState | null) => void;
    setExpandedHistoryGroups: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
    previewCdnFile: CdnFile | null;
    previewCdnFileUrl: React.ComponentProps<typeof CdnFilePreviewModal>['fileUrl'];
    cdnImageLoadingIds: React.ComponentProps<typeof CdnFilePreviewModal>['loadingIds'];
    setPreviewCdnFile: (file: CdnFile | null) => void;
    ensureCdnImageObjectUrl: (file: CdnFile) => unknown;
  };

/** The open task: a pending card while only its board summary is known, then the detail drawer. */
export function TaskDetailOverlay(props: TaskDetailOverlayProps) {
  const {
    showTaskDetail,
    selectedTask,
    summaryDetailError,
    setPendingTaskDelete,
    handleDuplicateTask,
    timeEntryForm,
    setTimeEntryForm,
    setShowTimeEntryModal,
    setExpandedHistoryGroups,
    previewCdnFile,
    setPreviewCdnFile,
    theme,
    locale,
  } = props;
  const shouldLoadDrawerModule = Boolean(showTaskDetail && selectedTask?.summaryOnly && !summaryDetailError);
  React.useEffect(() => {
    if (shouldLoadDrawerModule) {
      // The click can start loading code while the selected task is hydrated.
      // The lazy render still owns surfacing module failures and waits for canonical data.
      void loadTaskDetailDrawer().catch(() => undefined);
    }
  }, [shouldLoadDrawerModule]);

  if (!showTaskDetail) return null;
  return (
    <>
      {selectedTask?.summaryOnly && (
        <TaskDetailPending
          task={selectedTask}
          theme={theme}
          locale={locale}
          variant={props.detailVariant}
          error={summaryDetailError}
          onRetry={props.onRetrySummaryDetail}
          onClose={props.handleCloseTaskDetail}
        />
      )}
      {selectedTask && !selectedTask.summaryOnly && (
        <Suspense
          fallback={
            <TaskDetailPending
              task={selectedTask}
              theme={theme}
              locale={locale}
              variant={props.detailVariant}
              onClose={props.handleCloseTaskDetail}
            />
          }
        >
          <TaskDetailDrawer
            canLinkTaskBranch={props.canLinkTaskBranch}
            columns={props.columns}
            theme={props.theme}
            locale={props.locale}
            t={props.t}
            user={props.user}
            currentDetailTab={props.currentDetailTab}
            setEditDetailTab={props.setEditDetailTab}
            fullPageHref={props.fullPageHref}
            focusMode={props.focusMode}
            formatDateSafe={props.formatDateSafe}
            formatTime={props.formatTime}
            getAvatarInitials={props.getAvatarInitials}
            getAvatarColorClass={props.getAvatarColorClass}
            getSafeDisplayName={props.getSafeDisplayName}
            parsePickerDate={props.parsePickerDate}
            formatPickerDate={props.formatPickerDate}
            detailTaskColumn={props.detailTaskColumn}
            selectedTaskSprints={props.selectedTaskSprints}
            availableDetailSprints={props.availableDetailSprints}
            isSelectedTaskOverdue={props.isSelectedTaskOverdue}
            selectedTaskLastUpdated={props.selectedTaskLastUpdated}
            selectedTaskActivityCount={props.selectedTaskActivityCount}
            isEditingDetailDescription={props.isEditingDetailDescription}
            editDetailText={props.editDetailText}
            editDetailAreaRef={props.editDetailAreaRef}
            taskNote={props.taskNote}
            savedTaskNote={props.savedTaskNote}
            loadingTaskNote={props.loadingTaskNote}
            savingTaskNote={props.savingTaskNote}
            isTaskNoteDirty={props.isTaskNoteDirty}
            isEditingAssignee={props.isEditingAssignee}
            detailAssigneeEditorRef={props.detailAssigneeEditorRef}
            allAssignableOptions={props.allAssignableOptions}
            tempAssigneeId={props.tempAssigneeId}
            resolveAssigneeOption={props.resolveAssigneeOption}
            getTaskAssigneeAvatarUrl={props.getTaskAssigneeAvatarUrl}
            isEditingDueDate={props.isEditingDueDate}
            detailDueDateEditorRef={props.detailDueDateEditorRef}
            tempDueDate={props.tempDueDate}
            shouldPortalDetailDatepicker={props.shouldPortalDetailDatepicker}
            isCompactDetailLayout={props.isCompactDetailLayout}
            subtasks={props.subtasks}
            loadingSubtasks={props.loadingSubtasks}
            newSubTaskTitle={props.newSubTaskTitle}
            completedSubtasksCount={props.completedSubtasksCount}
            remainingSubtasksCount={props.remainingSubtasksCount}
            subtaskCompletionPercent={props.subtaskCompletionPercent}
            commentText={props.commentText}
            commentComposerName={props.commentComposerName}
            commentComposerAvatarUrl={props.commentComposerAvatarUrl}
            cdnFiles={props.cdnFiles}
            maxUploadFileMb={props.maxUploadFileMb}
            loadingCdnFiles={props.loadingCdnFiles}
            cdnUploading={props.cdnUploading}
            cdnDragOver={props.cdnDragOver}
            cdnImageObjectUrls={props.cdnImageObjectUrls}
            imageCdnFileCount={props.imageCdnFileCount}
            totalCdnFileSizeLabel={props.totalCdnFileSizeLabel}
            latestCdnFile={props.latestCdnFile}
            timeEntries={props.timeEntries}
            loadingTimeEntries={props.loadingTimeEntries}
            totalTrackedHours={props.totalTrackedHours}
            latestTimeEntry={props.latestTimeEntry}
            averageSessionHours={props.averageSessionHours}
            topTimeCategory={props.topTimeCategory}
            taskCommits={props.taskCommits}
            loadingTaskCommits={props.loadingTaskCommits}
            commitDiffModal={props.commitDiffModal}
            selectedCommitDiffFile={props.selectedCommitDiffFile}
            commitDiffSectionRefs={props.commitDiffSectionRefs}
            taskHistory={props.taskHistory}
            groupedTaskHistory={props.groupedTaskHistory}
            loadingTaskHistory={props.loadingTaskHistory}
            historyEntriesTodayCount={props.historyEntriesTodayCount}
            latestHistoryEntry={props.latestHistoryEntry}
            topHistoryFieldEntry={props.topHistoryFieldEntry}
            historyFilter={props.historyFilter}
            historySearch={props.historySearch}
            expandedHistoryGroups={props.expandedHistoryGroups}
            formatHistoryFieldLabel={props.formatHistoryFieldLabel}
            formatHistoryValue={props.formatHistoryValue}
            selectedTask={selectedTask}
            productName={props.currentProduct}
            variant={props.detailVariant}
            onClose={props.handleCloseTaskDetail}
            onCopyTaskLink={props.handleCopyTaskLink}
            onShareInChat={props.handleShareTaskInChat}
            onToggleFocusMode={props.handleToggleFocusMode}
            onOpenModal={props.handleOpenModal}
            onStartEditDescription={props.handleStartEditDescription}
            onCancelEditDescription={props.handleCancelEditDescription}
            onSaveDescription={props.handleSaveDescription}
            onEditDetailTextChange={props.setEditDetailText}
            onSaveTitle={props.handleSaveTitle}
            onSavePriority={props.handleSavePriority}
            onSaveColumnId={props.handleSaveColumnId}
            onTaskNoteChange={props.setTaskNote}
            onSaveTaskNote={props.handleSaveTaskNote}
            onStartEditAssignee={props.handleStartEditAssignee}
            onCancelEditAssignee={props.handleCancelEditAssignee}
            onSaveAssignee={props.handleSaveAssignee}
            onOpenBranchModalForDetail={props.handleOpenBranchModalForDetail}
            onSaveStoryPoints={props.handleSaveStoryPoints}
            onSavePlanning={props.handleSavePlanning}
            onStartEditDueDate={props.handleStartEditDueDate}
            onCancelEditDueDate={props.handleCancelEditDueDate}
            onTempDueDateChange={props.setTempDueDate}
            onSaveDueDate={props.handleSaveDueDate}
            onSaveSprints={props.handleSaveSprints}
            onNewSubTaskTitleChange={props.setNewSubTaskTitle}
            onAddSubTask={props.handleAddSubTask}
            onToggleSubTask={props.handleToggleSubTask}
            onEditSubTask={props.handleEditSubTask}
            onDeleteSubTask={props.handleDeleteSubTask}
            onCommentTextChange={props.setCommentText}
            onAddComment={props.handleAddComment}
            onDeleteComment={props.handleDeleteComment}
            canDeleteOthersComments={props.canDeleteTasks}
            onCdnDragOverChange={props.setCdnDragOver}
            onCdnUpload={props.handleCdnUpload}
            onCdnDownload={props.handleDownloadCdnFile}
            onCdnDelete={props.handleCdnDelete}
            onDeleteTimeEntry={props.handleDeleteTimeEntry}
            onShowCommitDiff={props.fetchCommitDiff}
            onFocusCommitDiffFile={props.focusCommitDiffFile}
            onHistoryFilterChange={props.setHistoryFilter}
            onHistorySearchChange={props.setHistorySearch}
            onFetchSubTasks={props.fetchSubTasks}
            onFetchCdnFiles={props.fetchCdnFiles}
            onFetchTaskCommits={props.fetchTaskCommits}
            onFetchTaskHistory={props.fetchTaskHistory}
            onDuplicateTask={handleDuplicateTask ? () => void handleDuplicateTask(selectedTask) : undefined}
            onDeleteTask={
              props.canDeleteTasks
                ? () => setPendingTaskDelete({ id: selectedTask.id, title: selectedTask.title })
                : undefined
            }
            onCdnPreview={file => {
              setPreviewCdnFile(file);
              void props.ensureCdnImageObjectUrl(file);
            }}
            onCreateTimeEntry={() => setShowTimeEntryModal(true)}
            onSaveTimerEntry={seed => {
              setTimeEntryForm({ ...timeEntryForm, ...seed });
              setShowTimeEntryModal(true);
            }}
            onCloseCommitDiff={() => props.setCommitDiffModal(null)}
            onToggleHistoryGroup={groupKey =>
              setExpandedHistoryGroups(previous => ({ ...previous, [groupKey]: !previous[groupKey] }))
            }
          />
        </Suspense>
      )}
      {previewCdnFile && (
        <CdnFilePreviewModal
          file={previewCdnFile}
          fileUrl={props.previewCdnFileUrl}
          loadingIds={props.cdnImageLoadingIds}
          locale={locale}
          theme={theme}
          t={props.t}
          onClose={() => setPreviewCdnFile(null)}
          onDownload={props.handleDownloadCdnFile}
        />
      )}
    </>
  );
}
