import React, { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAppDialog } from '@/context/AppDialogContext';
import { useAuth } from '@/context/AuthContext';
import { useChatHub } from '@/context/ChatHubContext';
import { useI18n } from '@/context/LanguageContext';
import { useProduct } from '@/context/ProductContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { findBillingFeature, useBillingOverview } from '@/features/billing/hooks/useBillingOverview';
import { readDashboardTaskFocus } from '@/features/dashboard/utils/taskFocus';
import {
  taskQueryKeys,
  useTaskAssigneesQuery,
  type ProjectUserOption,
  type Task,
  type TaskManagementProps,
} from '@/features/task-management';
import { translate } from '@/i18n';
import { getSortLocale } from '@/lib/format/localeFormatting';
import TaskBoardWorkspace from '../components/board/TaskBoardWorkspace';
import TaskWorkspaceMoreMenu from '../components/board/TaskWorkspaceMoreMenu';
import TaskWorkspaceToolbar from '../components/board/TaskWorkspaceToolbar';
import { EmbeddedDetailNotice } from '../components/detail/EmbeddedDetailNotice';
import { NoActiveSprintNotice } from '../components/sprints/NoActiveSprintNotice';
import TaskManagementOverlays from '../components/TaskManagementOverlays';
import { TaskGanttView } from '../components/views/TaskGanttView';
import { TaskListControls, TaskListView } from '../components/views/TaskListView';
import { DashboardFocusBanner } from '../components/workspace/DashboardFocusBanner';
import { WorkspaceError, WorkspaceLoading, WorkspaceWithoutProduct } from '../components/workspace/WorkspaceNotices';
import { BOARD_UTILITY_COLUMN_WIDTH, fitBoardColumnWidth } from '../hooks/lib/boardColumnWidth';
import { useAssigneeResolver } from '../hooks/useAssigneeResolver';
import { useDialogEscape } from '../hooks/useDialogEscape';
import { useDismissOnMouseDownOutside } from '../hooks/useDismissOnMouseDownOutside';
import { useOpenTaskPanels } from '../hooks/useOpenTaskPanels';
import { useOpenTaskSync } from '../hooks/useOpenTaskSync';
import { useProductColumns } from '../hooks/useProductColumns';
import { useRequestedTaskDetail } from '../hooks/useRequestedTaskDetail';
import { useSprintPlanning } from '../hooks/useSprintPlanning';
import { useTaskBoardModel } from '../hooks/useTaskBoardModel';
import { useTaskBoardMoves } from '../hooks/useTaskBoardMoves';
import { useTaskBoardUrlState } from '../hooks/useTaskBoardUrlState';
import { useTaskBranchProjects } from '../hooks/useTaskBranchProjects';
import { useTaskCardCommands } from '../hooks/useTaskCardCommands';
import { useTaskColumnEditor } from '../hooks/useTaskColumnEditor';
import { useTaskColumnOrder } from '../hooks/useTaskColumnOrder';
import { useTaskDeletion } from '../hooks/useTaskDeletion';
import { useTaskDetail } from '../hooks/useTaskDetail';
import { useTaskEditor } from '../hooks/useTaskEditor';
import { useTaskEditorInsights } from '../hooks/useTaskEditorInsights';
import { useTaskFeedback } from '../hooks/useTaskFeedback';
import { useTaskMutations } from '../hooks/useTaskMutations';
import { useBoardMenus, useBoardViewport, useTransparentEmbedPage } from '../hooks/useTaskPageEffects';
import { useTaskRealtimeSync } from '../hooks/useTaskRealtimeSync';
import { useTaskCardPreferences, useTaskListPreferences } from '../hooks/useTaskViewPreferences';
import { useTaskWorkspaceData } from '../hooks/useTaskWorkspaceData';
import { useTaskWorkspaceRecovery } from '../hooks/useTaskWorkspaceRecovery';
import { useTaskWorkspaceState } from '../hooks/useTaskWorkspaceState';
import type { BoardViewMode } from '../utils/board/boardViews';
import { localizeDefaultColumns } from '../utils/board/columnLabels';
import { exportTasksToExcel } from '../utils/board/exportTasks';
import {
  formatDateSafe,
  formatPickerDate,
  formatTime,
  getAvatarColorClass,
  getAvatarInitials,
  getColumnStatusLabel,
  getSafeDisplayName,
  isColumnDoneLike,
  parsePickerDate,
} from '../utils/taskDisplay';
import { countOpenSprintRolloverItems } from '../utils/viewModels';
import './TaskManagementWorkspace.css';

export { TaskListView } from '../components/views/TaskListView';
export { TaskGanttView } from '../components/views/TaskGanttView';

const NO_PROJECT_USERS: ProjectUserOption[] = [];

/**
 * The task workspace of the selected product: board, list and timeline of the active sprint with every dialog above
 * them. Embedded in another page, or in an iframe with `embedDetail=1`, it shows only the detail of one task.
 */
const TaskManagement: React.FC<TaskManagementProps> = ({
  embeddedMode = false,
  embeddedTaskId = null,
  detailVariant = 'modal',
  onEmbeddedClose,
}) => {
  const { theme } = useTheme();
  const { t, locale } = useI18n();
  const { currentProduct, currentProductId } = useProduct();
  const { user } = useAuth();
  const { connection, isConnected } = useChatHub();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { overview: billingOverview } = useBillingOverview({ entitlementsOnly: true });
  const feedback = useTaskFeedback(locale);
  const { addNotification, reportError } = feedback;

  const scope = `${user?.userId}:${currentProductId}`;
  const isEmbedDetail = embeddedMode || new URLSearchParams(location.search).get('embedDetail') === '1';
  const dashboardFocus = readDashboardTaskFocus(location.search);
  const currentSprintOnly = !dashboardFocus;
  const maxUploadFileMb = findBillingFeature(billingOverview, 'MaxUploadFileMb')?.limitValue;

  const workspace = useTaskWorkspaceState(scope);
  const { tasks, setTasks, selectedTask, setSelectedTask, setEditDetailTab, showTaskDetail, setShowTaskDetail } =
    workspace;
  const { editingTask, setEditingTask, formData, setFormData } = workspace;
  const { selectedTaskRef, deletedTaskIdsRef, deletedTaskScopeRef } = workspace;
  const appDialog = useAppDialog(() => `${currentProductId}:${selectedTask?.id}:${editingTask?.id}`);

  const { loading, error, sprints, canDeleteTasks, loadTasks, loadSprints, ...data } = useTaskWorkspaceData({
    currentProductId,
    currentSprintOnly,
    embeddedMode,
    workspace,
  });
  const { columns: loadedColumns, setColumns, columnLoadState, retryColumns } = useProductColumns(currentProductId);
  // Default English column names follow the interface language; team-defined names stay as typed.
  const columns = React.useMemo(() => localizeDefaultColumns(loadedColumns, locale), [loadedColumns, locale]);
  const { data: assignees } = useTaskAssigneesQuery(currentProductId);
  const projectUsers = assignees?.users ?? NO_PROJECT_USERS;
  const { resolveAssigneeOption, getTaskAssigneeAvatarUrl, myAssigneeOption } = useAssigneeResolver(
    projectUsers,
    user?.userId,
  );

  const { filter, setFilter, taskBoardView, setTaskBoardView } = useTaskBoardUrlState(embeddedMode);
  const cardPreferences = useTaskCardPreferences();
  const listPreferences = useTaskListPreferences(scope);
  const branchProjects = useTaskBranchProjects(scope, currentProductId, Boolean(user?.userId));
  const panels = useOpenTaskPanels({ currentProductId, detailVariant, workspace, reportError });
  const { fetchSubTasks } = panels;

  const board = useTaskBoardModel({ tasks, sprints, columns, projectUsers, filter, dashboardFocus, user, locale });
  const { currentSprint, sortedSprints, filteredTasks } = board;
  const { getColumnTasks, positionTaskInColumn } = useTaskColumnOrder({
    currentProductId,
    totalTasksByColumn: board.totalTasksByColumn,
    isPartialSnapshot: data.isPartialSnapshot,
    setTasks,
    feedback,
  });

  const recoverTaskWorkspace = useTaskWorkspaceRecovery({
    currentProductId,
    userId: user?.userId,
    selectedTaskRef,
    deletedTaskIdsRef,
    deletedTaskScopeRef,
    loadTasks,
    loadSprints,
    setTasks,
    setSelectedTask,
    setEditingTask,
    setShowTaskDetail,
  });
  useTaskRealtimeSync({
    deletedTaskIdsRef,
    taskRevisionRequired: Boolean(tasks[0]?.revision || selectedTask?.revision),
    connection,
    isConnected,
    currentProductId,
    currentSprint,
    addNotification,
    t,
    selectedTaskRef,
    setTasks,
    setSelectedTask,
    setShowTaskDetail,
    setEditingTask,
    setSubtasks: panels.setSubtasks,
    setCdnFiles: panels.setCdnFiles,
    setColumns,
    onRealtimeRecovered: recoverTaskWorkspace,
    onSummaryChanged: () => {
      void queryClient.invalidateQueries({ queryKey: taskQueryKeys.tasks(currentProductId, currentSprintOnly) });
    },
  });

  const [assigneeDropdownOpen, setAssigneeDropdownOpen] = useState(false);
  const assigneeFilterRef = useRef<HTMLDivElement>(null);
  useDismissOnMouseDownOutside(assigneeDropdownOpen, assigneeFilterRef, () => setAssigneeDropdownOpen(false));

  const mutations = useTaskMutations({ scope, currentProductId, workspace });
  const deletion = useTaskDeletion({
    scope,
    currentProductId,
    user,
    embeddedMode,
    onEmbeddedClose,
    t,
    workspace,
    captureScope: mutations.captureScope,
    refetchTasks: data.refetchTasks,
    recoverTaskWorkspace,
    feedback,
  });
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const { drag, branchFlow, handleDropTask } = useTaskBoardMoves({
    scope,
    currentProductId,
    user,
    columns,
    currentSprint,
    scrollContainerRef,
    onTaskClick: task => {
      setSelectedTask(task);
      setShowTaskDetail(true);
      void fetchSubTasks(task.id);
    },
    getColumnTasks,
    positionTaskInColumn,
    branchProjects,
    workspace,
    mutations,
    appDialog,
    feedback,
  });
  const { closeSprintModal, ...sprintPlanning } = useSprintPlanning({
    currentProductId,
    currentSprint,
    loadTasks,
    loadSprints,
    queryClient,
    feedback,
  });
  // Newest first, so the last one is the next to start.
  const plannedSprint = currentSprint ? undefined : sortedSprints.filter(sprint => sprint.status === 'planned').pop();
  // A planned sprint is started in the backlog, which first shows what is not ready.
  const openSprint = () =>
    plannedSprint
      ? navigate(`/crm/task-backlog?tab=sprints&section=sprint-${plannedSprint.id}`)
      : sprintPlanning.setShowSprintModal(true);
  const { backlogCreation, handleOpenModal, ...editor } = useTaskEditor({
    currentProductId,
    user,
    columns,
    currentSprint,
    sortedSprints,
    ready: data.sprintsSettled,
    workspace,
    updateTask: mutations.updateTask,
    loadTasks,
    openSprint,
    appDialog,
    feedback,
  });
  const editorInsights = useTaskEditorInsights({
    formData,
    editingTask,
    tasks,
    columns,
    projectUsers,
    hasDestination: Boolean(currentSprint || backlogCreation),
  });
  const columnEditor = useTaskColumnEditor({
    currentProductId,
    user,
    columns,
    setColumns,
    tasksByColumn: board.tasksByColumn,
    t,
    appDialog,
    feedback,
  });
  const todayIso = formatPickerDate(new Date());
  const detail = useTaskDetail({
    currentProductId,
    user,
    detailVariant,
    embeddedMode,
    isEmbedDetail,
    onEmbeddedClose,
    workspace,
    mutations,
    panels,
    board: { columns, sprints, sortedSprints, currentSprint, todayIso, getColumnTasks, loadTasks },
    projectUsers,
    resolveAssigneeOption,
    maxUploadFileMb,
    queryClient,
    appDialog,
    feedback,
  });
  const cardCommands = useTaskCardCommands({
    currentProductId,
    currentSprint,
    columns,
    getColumnTasks,
    setTasks,
    mutations,
    assignTask: detail.assignTask,
    myAssigneeOption,
    loadTasks,
    navigate,
    appDialog,
    feedback,
  });

  useDialogEscape([
    // The task dialog closes its nested pickers with Escape before itself.
    { open: editor.showModal },
    { open: sprintPlanning.showSprintModal, close: closeSprintModal },
    { open: branchFlow.showBranchPromptModal, close: branchFlow.closeBranchPrompt },
    { open: branchFlow.showBranchNameModal, close: branchFlow.closeBranchNameModal },
    { open: columnEditor.showAddColumnModal, close: columnEditor.closeAddColumnModal },
    { open: columnEditor.showRenameColumnModal, close: columnEditor.closeRenameColumnModal },
    { open: columnEditor.showDeleteColumnModal, close: columnEditor.closeDeleteColumnModal },
    { open: detail.overlayProps.showTimeEntryModal, close: detail.closeTimeEntryModal },
  ]);
  // The board container is absent while the tasks load and in the other views.
  const { boardViewportWidth, isCompactDetailLayout } = useBoardViewport(
    scrollContainerRef,
    `${loading}:${taskBoardView}`,
  );
  const menus = useBoardMenus();
  useTransparentEmbedPage(isEmbedDetail);
  const requestedTask = useRequestedTaskDetail({
    currentProductId,
    embeddedMode,
    embeddedTaskId,
    workspace,
    fetchSubTasks,
    feedback,
  });
  const { summaryDetailError, retrySummaryDetail } = useOpenTaskSync({
    scope,
    currentProductId,
    currentSprintOnly,
    workspace,
    queryClient,
    feedback,
  });

  const isTurkish = getSortLocale(locale).startsWith('tr');
  const sprintRolloverOpenItemsCount = React.useMemo(
    () => countOpenSprintRolloverItems(filteredTasks, columns),
    [columns, filteredTasks],
  );
  const columnStatusLabel = React.useCallback(
    (status: Parameters<typeof getColumnStatusLabel>[0]) => getColumnStatusLabel(status, locale),
    [locale],
  );
  const openTask = (task: Task) => {
    setSelectedTask(task);
    setEditDetailTab('edit');
    setShowTaskDetail(true);
    void fetchSubTasks(task.id);
  };
  const createTask = embeddedMode ? undefined : () => void handleOpenModal();
  const clearDashboardFocus = () => {
    const params = new URLSearchParams(location.search);
    params.delete('dashboardFocus');
    navigate({ pathname: location.pathname, search: params.toString() });
  };

  const overlays = (
    <TaskManagementOverlays
      {...detail.overlayProps}
      {...branchFlow}
      {...branchProjects}
      {...sprintPlanning}
      {...editor}
      {...editorInsights}
      {...columnEditor}
      {...deletion}
      theme={theme}
      locale={locale}
      t={t}
      user={user}
      embeddedMode={embeddedMode}
      currentProduct={currentProduct}
      columns={columns}
      tasksByColumn={board.tasksByColumn}
      currentSprint={currentSprint}
      sortedSprints={sortedSprints}
      sprintRolloverOpenItemsCount={sprintRolloverOpenItemsCount}
      projectUsers={projectUsers}
      editingTask={editingTask}
      formData={formData}
      setFormData={setFormData}
      canDeleteTasks={canDeleteTasks}
      handleOpenModal={handleOpenModal}
      handleDuplicateTask={cardCommands.handleDuplicateTask}
      summaryDetailError={summaryDetailError}
      onRetrySummaryDetail={retrySummaryDetail}
      isCompactDetailLayout={isCompactDetailLayout}
      resolveAssigneeOption={resolveAssigneeOption}
      getTaskAssigneeAvatarUrl={getTaskAssigneeAvatarUrl}
      formatDateSafe={formatDateSafe}
      formatTime={hours => formatTime(hours, locale)}
      getAvatarInitials={getAvatarInitials}
      getAvatarColorClass={getAvatarColorClass}
      getSafeDisplayName={getSafeDisplayName}
      parsePickerDate={parsePickerDate}
      formatPickerDate={formatPickerDate}
    />
  );

  return (
    <div
      role="presentation"
      onMouseMove={drag.handleMouseMove}
      onMouseUp={() => {
        drag.cleanupDragState();
        columnEditor.cancelColumnDrag();
      }}
      className={`enterprise-task-management min-h-full overflow-visible transition-colors duration-300 flex flex-col items-stretch ${isEmbedDetail ? 'bg-transparent' : getWorkspaceStyles(theme).pageBg}`}
      style={{
        backgroundAttachment: 'fixed',
        background: isEmbedDetail ? 'transparent' : undefined,
      }}
    >
      {!isEmbedDetail && loading && <WorkspaceLoading theme={theme} t={t} />}
      {!isEmbedDetail && error && !loading && (
        <WorkspaceError theme={theme} t={t} message={error} onRetry={() => void data.refetchTasks()} />
      )}
      {!isEmbedDetail && !currentProductId && !loading && (
        <WorkspaceWithoutProduct theme={theme} t={t} onSelectProduct={() => navigate('/crm/products')} />
      )}
      {isEmbedDetail && !showTaskDetail && (requestedTask.loading || requestedTask.error) && (
        <EmbeddedDetailNotice
          theme={theme}
          locale={locale}
          error={requestedTask.error}
          onClose={detail.handleCloseTaskDetail}
        />
      )}

      {!isEmbedDetail && !loading && !error && currentProductId && (
        <>
          <TaskWorkspaceToolbar
            theme={theme}
            productName={currentProduct}
            currentSprint={currentSprint}
            filteredTaskCount={filteredTasks.length}
            isTurkish={isTurkish}
            plannedPoints={board.stats.totalStoryPoints}
            completedPoints={board.stats.completedStoryPoints}
            title={translate(locale, 'taskWorkspace.heading')}
            activeView={taskBoardView}
            onChangeView={id => setTaskBoardView(id as BoardViewMode)}
            hasPlannedSprint={Boolean(plannedSprint)}
            onOpenSprint={openSprint}
            onCreateTask={createTask}
            tabsTrailing={
              embeddedMode ? null : (
                <TaskWorkspaceMoreMenu
                  locale={locale}
                  label={translate(locale, 'ui.viewModels.moreActions')}
                  exportLabel={translate(locale, 'ui.viewModels.export')}
                  exportDisabled={filteredTasks.length === 0}
                  onExport={() => exportTasksToExcel(filteredTasks, columns, locale)}
                  boardDisplay={taskBoardView === 'board' ? cardPreferences : undefined}
                />
              )
            }
          />
          {dashboardFocus && <DashboardFocusBanner locale={locale} onClear={clearDashboardFocus} />}
          {data.sprintsLoaded && !currentSprint && !dashboardFocus && !embeddedMode && (
            <NoActiveSprintNotice
              locale={locale}
              onOpenBacklog={() => navigate('/crm/task-backlog?planSprint=1')}
              onCreateTask={() => void handleOpenModal(undefined, true)}
            />
          )}
          {/* Board, list and timeline share one filter toolbar; only the board shows its columns below it. */}
          <TaskBoardWorkspace
            key={`task-board:${scope}`}
            {...board}
            {...menus}
            {...columnEditor}
            {...cardCommands}
            showBoard={taskBoardView === 'board'}
            theme={theme}
            locale={locale}
            t={t}
            todayIso={todayIso}
            currentUserId={user?.userId ?? null}
            canDeleteTasks={canDeleteTasks}
            filter={filter}
            setFilter={setFilter}
            assigneeDropdownOpen={assigneeDropdownOpen}
            setAssigneeDropdownOpen={setAssigneeDropdownOpen}
            assigneeFilterRef={assigneeFilterRef}
            columns={columns}
            columnLoadState={columnLoadState}
            retryColumns={retryColumns}
            isColumnDone={isColumnDoneLike}
            getColumnStatusLabel={columnStatusLabel}
            density={cardPreferences.density}
            cardDisplaySettings={cardPreferences.cardDisplaySettings}
            boardColumnWidth={fitBoardColumnWidth(boardViewportWidth, columns.length)}
            boardUtilityColumnWidth={BOARD_UTILITY_COLUMN_WIDTH}
            boardRailGapClass="gap-3"
            scrollContainerRef={scrollContainerRef}
            draggedTask={drag.draggedTask}
            dragSource={drag.dragSource}
            mousePos={drag.mousePos}
            handleMouseDown={drag.handleMouseDown}
            handleMouseUpOnTask={drag.handleMouseUpOnTask}
            handleDropTask={handleDropTask}
            handleOpenModal={handleOpenModal}
            onSetColumnWipLimit={columnEditor.handleSetColumnWipLimit}
            onQuickCreateInColumn={cardCommands.handleQuickCreateInColumn}
            handleMoveTaskToColumn={(task, columnId) => void cardCommands.handleColumnChange(task, columnId)}
            setSelectedTask={setSelectedTask}
            setEditDetailTab={setEditDetailTab}
            setShowTaskDetail={setShowTaskDetail}
            setPendingTaskDelete={deletion.setPendingTaskDelete}
            resolveAssigneeOption={resolveAssigneeOption}
            getTaskAssigneeAvatarUrl={getTaskAssigneeAvatarUrl}
            toolbarExtra={
              taskBoardView === 'list' ? (
                <TaskListControls
                  isTurkish={isTurkish}
                  columns={columns}
                  getColumnStatusLabel={columnStatusLabel}
                  groupBy={listPreferences.groupBy}
                  onGroupByChange={listPreferences.setGroupBy}
                  hidden={listPreferences.hiddenFields}
                  onHiddenChange={listPreferences.setHiddenFields}
                />
              ) : undefined
            }
          />
          {taskBoardView === 'list' && (
            <TaskListView
              key={`task-list:${scope}`}
              theme={theme}
              tasks={filteredTasks}
              columns={columns}
              isTurkish={isTurkish}
              formatDateSafe={formatDateSafe}
              getColumnStatusLabel={columnStatusLabel}
              todayIso={todayIso}
              hiddenFields={listPreferences.hiddenFields}
              onHiddenFieldsChange={listPreferences.setHiddenFields}
              groupBy={listPreferences.groupBy}
              onGroupByChange={listPreferences.setGroupBy}
              hideControls
              onChangeColumn={cardCommands.handleColumnChange}
              onChangePriority={cardCommands.handlePriorityChange}
              onOpenTask={openTask}
            />
          )}
          {taskBoardView === 'gantt' && (
            <TaskGanttView
              key={`task-timeline:${scope}`}
              onCreateTask={createTask}
              onShowList={() => setTaskBoardView('list')}
              theme={theme}
              tasks={filteredTasks}
              columns={columns}
              sprint={currentSprint}
              isTurkish={isTurkish}
              formatDateSafe={formatDateSafe}
              onOpenTask={openTask}
            />
          )}
          {overlays}
        </>
      )}
      {isEmbedDetail && overlays}
    </div>
  );
};

export default TaskManagement;
