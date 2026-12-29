import { localeFor, translateFor } from '@/i18n';
import { PHONE_QUERY, useMediaQuery } from '../../hooks/useMediaQuery';
import React from 'react';
import DeliveryFollowups from '@/features/delivery-control/components/DeliveryFollowups';
import CommitDiffModal from '../git/CommitDiffModal';
import TaskCommitsPanel from '../git/TaskCommitsPanel';
import TaskDocumentsPanel from '../attachments/TaskDocumentsPanel';
import TaskSubtasksPanel from './TaskSubtasksPanel';
import TaskTimeTrackingPanel from '../time-tracking/TaskTimeTrackingPanel';
import TaskActivityFeed from '../activity/TaskActivityFeed';
import TaskDetailHeader from './TaskDetailHeader';
import TaskDetailTabs from './TaskDetailTabs';
import TaskDescriptionSection from './TaskDescriptionSection';
import { TaskPhoneComposer } from './TaskPhoneComposer';
import TaskPrivateNoteSection from './TaskPrivateNoteSection';
import TaskPropertiesInspector from './TaskPropertiesInspector';
import TaskPlanningSection from '../planning/TaskPlanningSection';
import { useTaskTimer, type TimerEntrySeed } from '../../utils/taskTimer';
import { keepTabInside, useModalPage } from './modalPage';
import { useBranchNameCopy } from './useBranchNameCopy';
import { useTaskDetailShortcuts } from './useTaskDetailShortcuts';
import './TaskDetailWorkspace.css';
import type {
  AssigneeOption,
  CdnFile,
  CommitDiffFile,
  CommitDiffModalState,
  ProductColumn,
  SubTask,
  Task,
  TaskGitCommit,
  TaskHistoryEntry,
  TimeEntry,
} from '../../types';
import type { SprintItem } from '../../api/taskData';
import type { TaskHistoryFilter, TaskHistoryGroup } from '../../utils/viewModels';

export type TaskDetailTab = 'edit' | 'preview' | 'subtasks' | 'documents' | 'timetracking' | 'history' | 'commits';

export type TaskDetailDrawerProps = {
  canLinkTaskBranch?: boolean;
  selectedTask: Task;
  productName?: string;
  columns: ProductColumn[];
  theme: 'light' | 'dark';
  locale: string;
  t: (key: string, params?: Record<string, string>) => string;
  user?: { userId?: number | null } | null;
  currentDetailTab: TaskDetailTab;
  setEditDetailTab: React.Dispatch<React.SetStateAction<TaskDetailTab>>;
  variant?: 'modal' | 'page';
  fullPageHref?: string;
  focusMode?: boolean;
  onClose: () => void;
  onCopyTaskLink?: () => void;
  /** Opens chat with this task waiting to be shared; the button is hidden when not given. */
  onShareInChat?: () => void;
  /** Opens the delete confirmation; omitted when the user may not delete tasks. */
  onDeleteTask?: () => void;
  onDuplicateTask?: () => void;
  onToggleFocusMode?: () => void;
  onOpenModal: (task?: Task) => void;
  formatDateSafe: (value: string) => string;
  formatTime: (hours: number) => string;
  getAvatarInitials: (name?: string | null) => string;
  getAvatarColorClass: (name: string | undefined | null, palette: string[]) => string;
  getSafeDisplayName?: (name?: string | null, fallback?: string) => string;
  parsePickerDate: (value?: string) => Date | null;
  formatPickerDate: (value: Date | null) => string;
  detailTaskColumn: ProductColumn | null;
  selectedTaskSprints: Array<{ id: number; name: string; isCurrent?: boolean }>;
  availableDetailSprints: SprintItem[];
  isSelectedTaskOverdue: boolean;
  selectedTaskLastUpdated: string | null;
  selectedTaskActivityCount: number;
  isEditingDetailDescription: boolean;
  editDetailText: string;
  editDetailAreaRef: React.RefObject<HTMLTextAreaElement | null>;
  onStartEditDescription: () => void;
  onCancelEditDescription: () => void;
  onSaveDescription: () => void;
  onEditDetailTextChange: (value: string) => void;
  onSaveTitle: (value: string) => void;
  onSavePriority: (value: Task['priority']) => void;
  onSaveColumnId: (value: number) => void;
  taskNote: string;
  savedTaskNote?: string;
  loadingTaskNote: boolean;
  savingTaskNote: boolean;
  isTaskNoteDirty: boolean;
  onTaskNoteChange: (value: string) => void;
  onSaveTaskNote: () => void;
  isEditingAssignee: boolean;
  detailAssigneeEditorRef: React.RefObject<HTMLDivElement | null>;
  allAssignableOptions?: AssigneeOption[];
  tempAssigneeId: number | null;
  onStartEditAssignee: () => void;
  onCancelEditAssignee: () => void;
  onSaveAssignee: (assignee: AssigneeOption | null) => void | Promise<void>;
  resolveAssigneeOption: (task: Partial<Task>) => AssigneeOption | null;
  getTaskAssigneeAvatarUrl: (task: Partial<Task>) => string | null | undefined;
  onOpenBranchModalForDetail: () => void;
  onSaveStoryPoints: (value: number | null) => void;
  /** Saves the planning fields (type, epic, acceptance criteria, estimates). Rejects when the save fails. */
  onSavePlanning?: (
    changes: Partial<Omit<import('../../api/taskPlanningApi').TaskPlanningPayload, 'expectedRevision'>>,
  ) => Promise<void>;
  isEditingDueDate: boolean;
  detailDueDateEditorRef: React.RefObject<HTMLDivElement | null>;
  tempDueDate: string;
  shouldPortalDetailDatepicker: boolean;
  isCompactDetailLayout: boolean;
  onStartEditDueDate: () => void;
  onCancelEditDueDate: () => void;
  onTempDueDateChange: (value: string) => void;
  onSaveDueDate: (value: string) => void;
  onSaveSprints: (ids: number[]) => void;
  subtasks: SubTask[];
  loadingSubtasks: boolean;
  newSubTaskTitle: string;
  completedSubtasksCount: number;
  remainingSubtasksCount: number;
  subtaskCompletionPercent: number;
  onNewSubTaskTitleChange: (value: string) => void;
  onAddSubTask: () => void;
  onToggleSubTask: (subtask: SubTask) => void;
  onEditSubTask?: (subtask: SubTask, title: string) => Promise<boolean>;
  onDeleteSubTask: (subtaskId: number) => void;
  commentText: string;
  commentComposerName: string;
  commentComposerAvatarUrl?: string | null;
  onCommentTextChange: (value: string) => void;
  onAddComment: () => void | Promise<void>;
  onDeleteComment: (taskId: number, commentId: number) => void;
  canDeleteOthersComments: boolean;
  cdnFiles: CdnFile[];
  maxUploadFileMb?: number | null;
  loadingCdnFiles: boolean;
  cdnUploading: boolean;
  cdnDragOver: boolean;
  cdnImageObjectUrls: Record<number, string>;
  imageCdnFileCount: number;
  totalCdnFileSizeLabel: string;
  latestCdnFile: CdnFile | null;
  onCdnDragOverChange: (value: boolean) => void;
  onCdnUpload: (file: File) => void;
  onCdnPreview: (file: CdnFile) => void;
  onCdnDownload: (fileId: number, fileName: string) => void;
  onCdnDelete: (fileId: number) => void;
  timeEntries: TimeEntry[];
  loadingTimeEntries: boolean;
  totalTrackedHours: number;
  latestTimeEntry: TimeEntry | null;
  averageSessionHours: number;
  topTimeCategory: [TimeEntry['category'], number] | undefined;
  onCreateTimeEntry: () => void;
  /** Opens the time-entry form filled from the detail's timer; the timer is hidden when not given. */
  onSaveTimerEntry?: (seed: TimerEntrySeed) => void;
  onDeleteTimeEntry: (entryId: number) => void;
  taskCommits: TaskGitCommit[];
  loadingTaskCommits: boolean;
  commitDiffModal: CommitDiffModalState | null;
  selectedCommitDiffFile: CommitDiffFile | null;
  commitDiffSectionRefs: React.MutableRefObject<Record<string, HTMLDivElement | null>>;
  onShowCommitDiff: (sha: string) => void;
  onCloseCommitDiff: () => void;
  onFocusCommitDiffFile: (fileId: string) => void;
  taskHistory: TaskHistoryEntry[];
  groupedTaskHistory: TaskHistoryGroup[];
  loadingTaskHistory: boolean;
  historyEntriesTodayCount: number;
  latestHistoryEntry: TaskHistoryEntry | null;
  topHistoryFieldEntry: [string, number] | undefined;
  historyFilter: TaskHistoryFilter;
  historySearch: string;
  expandedHistoryGroups: Record<string, boolean>;
  formatHistoryFieldLabel: (field?: string | null) => string;
  formatHistoryValue: (value?: string | null) => string;
  onHistoryFilterChange: React.Dispatch<React.SetStateAction<TaskHistoryFilter>>;
  onHistorySearchChange: (value: string) => void;
  onToggleHistoryGroup: (groupKey: string) => void;
  onFetchSubTasks: (taskId: number) => void;
  onFetchCdnFiles: (taskId: number) => void;
  onFetchTaskCommits: (taskId: number) => void;
  onFetchTaskHistory: (taskId: number) => void;
};

export default function TaskDetailDrawer(props: TaskDetailDrawerProps) {
  const {
    selectedTask,
    theme,
    locale,
    t,
    user,
    currentDetailTab,
    setEditDetailTab,
    variant = 'modal',
    focusMode = false,
    onClose,
    formatDateSafe,
    formatTime,
    onOpenBranchModalForDetail,
    canLinkTaskBranch = false,
    subtasks,
    loadingSubtasks,
    newSubTaskTitle,
    completedSubtasksCount,
    remainingSubtasksCount,
    subtaskCompletionPercent,
    onNewSubTaskTitleChange,
    onAddSubTask,
    onToggleSubTask,
    onDeleteSubTask,
    cdnFiles,
    loadingCdnFiles,
    cdnUploading,
    cdnDragOver,
    cdnImageObjectUrls,
    imageCdnFileCount,
    totalCdnFileSizeLabel,
    latestCdnFile,
    onCdnDragOverChange,
    onCdnUpload,
    onCdnPreview,
    onCdnDownload,
    onCdnDelete,
    timeEntries,
    loadingTimeEntries,
    totalTrackedHours,
    latestTimeEntry,
    averageSessionHours,
    topTimeCategory,
    onCreateTimeEntry,
    onDeleteTimeEntry,
    taskCommits,
    loadingTaskCommits,
    commitDiffModal,
    selectedCommitDiffFile,
    commitDiffSectionRefs,
    onShowCommitDiff,
    onCloseCommitDiff,
    onFocusCommitDiffFile,
    onFetchSubTasks,
    onFetchCdnFiles,
  } = props;
  const isPage = variant === 'page';
  const tr = locale.startsWith('tr');
  const [propertiesOpen, setPropertiesOpen] = React.useState(false);
  const toggleProperties = () => setPropertiesOpen(value => !value);
  const phone = useMediaQuery(PHONE_QUERY);
  const contentRef = React.useRef<HTMLDivElement>(null);
  const dialogRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    setPropertiesOpen(false);
  }, [selectedTask.id]);
  const taskTimer = useTaskTimer(props.onSaveTimerEntry ? user?.userId : null);
  const stopTimer = React.useCallback(() => {
    const seed = taskTimer.stop();
    if (seed) {
      setEditDetailTab('timetracking');
      props.onSaveTimerEntry?.(seed);
    }
  }, [taskTimer, setEditDetailTab, props.onSaveTimerEntry]); // eslint-disable-line react-hooks/exhaustive-deps
  const { branchCopy, copyBranchName } = useBranchNameCopy(selectedTask);
  useModalPage(!isPage, dialogRef);
  // Comments and history live in the Details activity stream (as in Jira); old deep links land there.
  // Development (branch/commits) is only relevant once GitLab is connected or the task already carries code history.
  const showDevelopment = canLinkTaskBranch || Boolean(selectedTask.branchName) || taskCommits.length > 0;
  const requestedTab: TaskDetailTab =
    currentDetailTab === 'preview' || currentDetailTab === 'history' ? 'edit' : currentDetailTab;
  const activeTab: TaskDetailTab = requestedTab === 'commits' && !showDevelopment ? 'edit' : requestedTab;
  const tabs = [
    { id: 'edit' as const, label: translateFor(tr, 'ui.taskDetailDrawer.details') },
    // Tab counts carry the overview numbers (done / total, hours) that used to repeat in a summary strip.
    {
      id: 'subtasks' as const,
      label: translateFor(tr, 'ui.taskDetailDrawer.subtasks'),
      count: subtasks.length ? `${completedSubtasksCount}/${subtasks.length}` : 0,
      load: () => onFetchSubTasks(selectedTask.id),
    },
    {
      id: 'documents' as const,
      label: translateFor(tr, 'ui.taskDetailDrawer.documents'),
      count: cdnFiles.length,
      load: () => onFetchCdnFiles(selectedTask.id),
    },
    {
      id: 'timetracking' as const,
      label: translateFor(tr, 'ui.taskDetailDrawer.time'),
      count: timeEntries.length ? formatTime(totalTrackedHours) : 0,
    },
    ...(showDevelopment
      ? [
          {
            id: 'commits' as const,
            label: translateFor(tr, 'ui.taskDetailDrawer.development'),
            count: taskCommits.length,
          },
        ]
      : []),
  ];
  const selectTab = React.useCallback(
    (tab: { id: TaskDetailTab; load?: () => void }) => {
      setEditDetailTab(tab.id);
      tab.load?.();
      if (contentRef.current) contentRef.current.scrollTop = 0;
    },
    [setEditDetailTab],
  );
  useTaskDetailShortcuts({
    dialogRef,
    tabs,
    selectTab,
    copyBranchName,
    onCopyTaskLink: props.onCopyTaskLink,
    // Focus mode hides the properties panel.
    onToggleProperties: focusMode ? undefined : toggleProperties,
  });
  const subtasksSection = (
    <TaskSubtasksPanel
      subtasks={subtasks}
      loadingSubtasks={loadingSubtasks}
      newSubTaskTitle={newSubTaskTitle}
      completedSubtasksCount={completedSubtasksCount}
      remainingSubtasksCount={remainingSubtasksCount}
      subtaskCompletionPercent={subtaskCompletionPercent}
      locale={locale}
      theme={theme}
      t={t}
      onNewSubTaskTitleChange={onNewSubTaskTitleChange}
      onAddSubTask={onAddSubTask}
      onToggleSubTask={onToggleSubTask}
      onEditSubTask={props.onEditSubTask}
      onDeleteSubTask={onDeleteSubTask}
    />
  );
  const documentsSection = (
    <TaskDocumentsPanel
      maxUploadFileMb={props.maxUploadFileMb}
      selectedTaskId={selectedTask.id}
      cdnFiles={cdnFiles}
      loadingCdnFiles={loadingCdnFiles}
      cdnUploading={cdnUploading}
      cdnDragOver={cdnDragOver}
      cdnImageObjectUrls={cdnImageObjectUrls}
      imageCdnFileCount={imageCdnFileCount}
      totalCdnFileSizeLabel={totalCdnFileSizeLabel}
      latestCdnFile={latestCdnFile}
      locale={locale}
      theme={theme}
      t={t}
      onDragOverChange={onCdnDragOverChange}
      onUpload={onCdnUpload}
      onPreview={onCdnPreview}
      onDownload={onCdnDownload}
      onDelete={onCdnDelete}
    />
  );
  const timetrackingSection = (
    <TaskTimeTrackingPanel
      timeEntries={timeEntries}
      loadingTimeEntries={loadingTimeEntries}
      totalTrackedHours={totalTrackedHours}
      latestTimeEntry={latestTimeEntry}
      averageSessionHours={averageSessionHours}
      topTimeCategory={topTimeCategory}
      locale={locale}
      theme={theme}
      t={t}
      formatTime={formatTime}
      formatDateSafe={formatDateSafe}
      onCreateTimeEntry={onCreateTimeEntry}
      onDeleteTimeEntry={onDeleteTimeEntry}
    />
  );
  const commitsSection = (
    <TaskCommitsPanel
      taskCommits={taskCommits}
      loadingTaskCommits={loadingTaskCommits}
      branchName={selectedTask.branchName}
      locale={locale}
      theme={theme}
      formatDateSafe={formatDateSafe}
      onShowDiff={onShowCommitDiff}
    >
      {commitDiffModal ? (
        <CommitDiffModal
          modal={commitDiffModal}
          selectedFile={selectedCommitDiffFile}
          branchName={selectedTask.branchName}
          locale={locale}
          theme={theme}
          sectionRefs={commitDiffSectionRefs}
          onClose={onCloseCommitDiff}
          onFocusFile={onFocusCommitDiffFile}
        />
      ) : null}
    </TaskCommitsPanel>
  );
  const development = (
    <section className="task-development">
      <div className="task-section-heading">
        <h2>{translateFor(tr, 'ui.taskDetailDrawer.development')}</h2>
        {canLinkTaskBranch && (
          <button type="button" className="task-property-link" onClick={onOpenBranchModalForDetail}>
            {selectedTask.branchName || translateFor(tr, 'ui.taskDetailDrawer.linkBranch')}
          </button>
        )}
      </div>
      {commitsSection}
    </section>
  );
  const overview = (
    <>
      <TaskDescriptionSection {...props} />
      <TaskPlanningSection selectedTask={selectedTask} locale={locale} onSavePlanning={props.onSavePlanning} />
      <TaskPrivateNoteSection {...props} />
      <div className="task-activity-anchor">
        <TaskActivityFeed {...props} />
      </div>
      <DeliveryFollowups
        productId={selectedTask.productId}
        workType="Task"
        workId={selectedTask.id}
        userId={user?.userId}
        hideWhenEmpty
        locale={localeFor(tr)}
        theme={theme}
      />
    </>
  );
  return (
    <div
      role="presentation"
      className={`task-workspace-root ${theme === 'dark' ? 'task-theme-dark' : 'task-theme-light'} ${isPage ? 'task-workspace-page' : 'task-workspace-overlay'}`}
      onClick={event => {
        if (event.target !== event.currentTarget) event.stopPropagation();
        else if (!isPage) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role={isPage ? undefined : 'dialog'}
        aria-modal={isPage ? undefined : true}
        aria-label={`${translateFor(tr, 'ui.taskDetailDrawer.task')} ${selectedTask.id}`}
        className={`task-workspace ${focusMode ? 'task-focus-mode' : ''}`}
        onKeyDown={event => {
          if (!isPage) keepTabInside(event);
        }}
      >
        <TaskDetailHeader
          {...props}
          propertiesOpen={propertiesOpen}
          onToggleProperties={toggleProperties}
          onCopyBranchName={copyBranchName}
          branchCopy={branchCopy}
          timer={
            props.onSaveTimerEntry && user?.userId
              ? {
                  state: taskTimer.timer,
                  now: taskTimer.now,
                  onStart: () => taskTimer.start(selectedTask),
                  onStop: stopTimer,
                }
              : undefined
          }
        />
        <TaskDetailTabs
          label={translateFor(tr, 'ui.taskDetailTabs.sections')}
          tabs={tabs}
          value={activeTab}
          onChange={selectTab}
        />
        <div className={`task-workspace-body ${propertiesOpen ? 'task-properties-open' : ''}`}>
          <div
            ref={contentRef}
            id="task-section"
            role="tabpanel"
            aria-labelledby={`task-tab-${activeTab}`}
            tabIndex={0}
            className="task-workspace-content"
          >
            {activeTab === 'edit' && overview}
            {activeTab === 'subtasks' && (
              <section className="task-workspace-section">
                <h2>{translateFor(tr, 'ui.taskDetailDrawer.subtasks')}</h2>
                {subtasksSection}
              </section>
            )}
            {activeTab === 'documents' && documentsSection}
            {activeTab === 'timetracking' && timetrackingSection}
            {activeTab === 'commits' && development}
          </div>
          {!focusMode && (
            <>
              <button
                type="button"
                tabIndex={-1}
                aria-label={translateFor(tr, 'ui.taskDetailDrawer.closeProperties')}
                className="task-inspector-scrim"
                onClick={() => setPropertiesOpen(false)}
              />
              <aside id="task-properties" className="task-properties-inspector">
                <div className="task-section-heading">
                  <h2>{translateFor(tr, 'ui.taskDetailDrawer.properties')}</h2>
                  <button
                    type="button"
                    className="task-quiet-button task-properties-toggle"
                    onClick={() => setPropertiesOpen(false)}
                    aria-label={translateFor(tr, 'ui.taskDetailDrawer.closeProperties')}
                  >
                    ✕
                  </button>
                </div>
                <TaskPropertiesInspector {...props} />
              </aside>
            </>
          )}
        </div>
        {phone && activeTab === 'edit' && selectedTask.id > 0 && (
          <TaskPhoneComposer
            tr={tr}
            value={props.commentText}
            onChange={props.onCommentTextChange}
            onSend={props.onAddComment}
          />
        )}
      </div>
    </div>
  );
}
