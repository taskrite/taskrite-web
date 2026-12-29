import React from 'react';
import { useNavigate } from 'react-router-dom';
import EnterpriseState from '@/components/feedback/EnterpriseState';
import { EnterpriseMetaPill, PageHeader, PageTabs } from '@/components/layout/EnterpriseShell';
import { WorkspaceButton } from '@/components/ui/WorkspaceUI';
import { useI18n } from '@/context/LanguageContext';
import { useProduct } from '@/context/ProductContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { SprintItem, TaskItem } from '@/features/task-management';
import TaskManagement from '@/features/task-management/pages/TaskManagement';
import '@/features/task-management/pages/TaskManagementWorkspace.css';
import { useWorkspaceAsyncScope } from '@/hooks/useAsyncScope';
import { translate } from '@/i18n';
import { CompleteSprintDialog } from '../components/CompleteSprintDialog';
import { EpicOverview } from '../components/EpicOverview';
import { InsightsTab } from '../components/InsightsTab';
import { PlanningTab } from '../components/planning/PlanningTab';
import { SprintCalendarView } from '../components/SprintCalendarView';
import { SprintDraftDialog } from '../components/SprintDraftDialog';
import { useSprintClosure } from '../components/SprintReadout';
import { SprintScheduleDialog } from '../components/SprintScheduleDialog';
import { SprintsTab } from '../components/sprints/SprintsTab';
import { useBacklogNavigation } from '../hooks/useBacklogNavigation';
import { useBacklogRealtime } from '../hooks/useBacklogRealtime';
import { useBacklogSprints } from '../hooks/useBacklogSprints';
import { useBacklogTaskRefresh } from '../hooks/useBacklogTaskRefresh';
import { usePlanningGroupState, useSectionTaskState } from '../hooks/useBacklogTaskState';
import { useBacklogViewRestore } from '../hooks/useBacklogViewRestore';
import { useBacklogViewState } from '../hooks/useBacklogViewState';
import { useBulkSprintMove } from '../hooks/useBulkSprintMove';
import { usePlanningBoardActions } from '../hooks/usePlanningBoardActions';
import { usePlanningGroupLoading, usePlanningSnapshotReader } from '../hooks/usePlanningGroupLoading';
import { useProductScope } from '../hooks/useProductScope';
import { useSectionTaskActions } from '../hooks/useSectionTaskActions';
import { useSectionTaskLoading } from '../hooks/useSectionTaskLoading';
import { useSelectedSection } from '../hooks/useSelectedSection';
import { useSprintDraft } from '../hooks/useSprintDraft';
import { useSprintLifecycle } from '../hooks/useSprintLifecycle';
import { useTaskDrag } from '../hooks/useTaskDrag';
import { useTaskSelection } from '../hooks/useTaskSelection';
import { useTaskSprintAssignments } from '../hooks/useTaskSprintAssignments';
import type { BacklogTab } from '../utils/backlogNavigationState';
import {
  buildBacklogSections,
  isBacklogSprint,
  selectPlanningSections,
  sprintStatusLabel,
} from '../utils/backlogSections';
import { createSprintText } from '../utils/backlogText';
import { startOfToday } from '../utils/dueDate';
import { findNextSprints } from '../utils/sprintPlanningModel';
import { buildSprintPortfolioStats } from '../utils/taskBacklogMetrics';
import { isTaskDone } from '../utils/taskWorkflow';

const TABS: ReadonlyArray<{ id: BacklogTab; labelKey: string }> = [
  { id: 'backlog', labelKey: 'auto.taskBacklogPlanner_planningTab' },
  { id: 'sprints', labelKey: 'auto.taskBacklogPlanner_sprintsTab' },
  { id: 'epics', labelKey: 'taskPlanning.epicsTab' },
  { id: 'timeline', labelKey: 'auto.taskBacklogPlanner_timelineTab' },
  { id: 'insights', labelKey: 'auto.taskBacklogPlanner_insightsTab' },
];

const TaskBacklogList: React.FC = () => {
  const scope = useWorkspaceAsyncScope();
  return <ScopedBacklogList key={scope.key} scope={scope} />;
};

/** Mounted anew for each account, product and session, so nothing here has to be reset when those change. */
function ScopedBacklogList({ scope }: { scope: ReturnType<typeof useWorkspaceAsyncScope> }) {
  const navigate = useNavigate();
  const { currentProduct, currentProductId } = useProduct();
  const { theme } = useTheme();
  const { locale } = useI18n();
  const workspace = getWorkspaceStyles(theme);
  const sprintText = createSprintText(locale);
  const savingHintId = React.useId();
  const productScope = useProductScope(currentProductId);

  const { view, changeView, clearFilters, showSection } = useBacklogViewState();
  const [expandedSections, setExpandedSections] = React.useState<Record<string, boolean>>({});
  const [saving, setSaving] = React.useState(false);
  const [scheduledSprint, setScheduledSprint] = React.useState<SprintItem | null>(null);
  const [refreshVersion, refreshTasks] = React.useReducer((version: number) => version + 1, 0);
  const planningGroups = usePlanningGroupState();
  const sectionTasks = useSectionTaskState();
  const drag = useTaskDrag();
  const { scrollRef, restorePagesRef, saveContext } = useBacklogViewRestore({
    productId: currentProductId,
    expandedSections,
    setExpandedSections,
    planningGroups,
  });

  const { setTasks: setGroupTasks } = planningGroups;
  const { setTasks: setSectionTasks } = sectionTasks;
  const forgetTasks = React.useCallback(() => {
    setSectionTasks([]);
    setGroupTasks({});
  }, [setGroupTasks, setSectionTasks]);
  const { sprints, columns, loading, error, ready, loadSprints } = useBacklogSprints({
    productId: currentProductId,
    scope,
    onAccessDenied: forgetTasks,
  });
  const reloadSprints = React.useCallback(() => void loadSprints(true), [loadSprints]);
  useBacklogRealtime({ productId: currentProductId, loadSprints, refreshTasks });

  const today = React.useMemo(startOfToday, []);
  const isDone = React.useCallback((task: TaskItem) => isTaskDone(task, columns), [columns]);
  const activeSprint = React.useMemo(() => sprints.find(sprint => sprint.status === 'active') ?? null, [sprints]);
  const plannedSprints = React.useMemo(
    () => sprints.filter(sprint => sprint.status === 'planned' && !isBacklogSprint(sprint)),
    [sprints],
  );
  const sections = React.useMemo(() => buildBacklogSections(sprints, locale), [locale, sprints]);
  const planningSections = React.useMemo(() => selectPlanningSections(sections), [sections]);
  const currentSection = useSelectedSection({
    productId: currentProductId,
    view,
    sections,
    sectionsReady: ready,
    activeSprint,
    showSection,
  });

  const readSnapshot = usePlanningSnapshotReader(currentProductId, productScope, planningSections);
  useBacklogTaskRefresh({
    refreshVersion,
    paused: saving,
    productId: currentProductId,
    sections,
    selectedSectionId: view.section,
    readSnapshot,
    planningGroups,
    sectionTasks,
  });
  usePlanningGroupLoading({
    productId: currentProductId,
    visible: view.tab === 'backlog',
    planningSections,
    readSnapshot,
    planningGroups,
    restorePagesRef,
  });
  useSectionTaskLoading({
    productId: currentProductId,
    scope,
    selectedSectionId: view.section,
    currentSection,
    sectionTasks,
  });
  const sectionClosure = useSprintClosure(
    currentSection.sprint?.id,
    currentSection.sprint?.status ?? currentSection.status,
    sectionTasks.totalCount,
  );

  const selection = useTaskSelection(view);
  const { assignSprints, addToSprint, removeFromSprint } = useTaskSprintAssignments({
    productId: currentProductId,
    productScope,
    sprints,
    setSectionTasks,
    loadSprints,
  });
  const { progress: bulkProgress, moveTasks } = useBulkSprintMove({ saving, setSaving, assignSprints });
  const planningActions = usePlanningBoardActions({
    productId: currentProductId,
    productScope,
    view,
    sprints,
    planningSections,
    planningGroups,
    readSnapshot,
    selection,
    drag,
    saving,
    setSaving,
    assignSprints,
    moveTasks,
    refreshTasks,
  });
  const sectionActions = useSectionTaskActions({
    productId: currentProductId,
    productScope,
    currentSection,
    sectionTasks,
    selection,
    drag,
    saving,
    setSaving,
    assignSprints,
    moveTasks,
    loadSprints,
  });
  const lifecycle = useSprintLifecycle({
    productId: currentProductId,
    productScope,
    activeSprint,
    saving,
    setSaving,
    loadSprints,
    refreshTasks,
  });
  const sprintDraft = useSprintDraft({ productId: currentProductId, productScope, sprints, loadSprints });
  const { openTaskId, openTask, closeTask, openSprint } = useBacklogNavigation({
    onBeforeLeave: saveContext,
    onTaskClosed: reloadSprints,
  });

  if (loading)
    return (
      <PageNotice
        title={translate(locale, 'ui.taskBacklogList.loadingBacklog')}
        description={translate(locale, 'ui.taskBacklogList.preparingSprintTaskLists')}
        variant="loading"
      />
    );
  if (error)
    return (
      <PageNotice
        title={translate(locale, 'ui.taskBacklogList.couldNotOpenBacklog')}
        description={error}
        variant="error"
      />
    );
  if (!currentProductId)
    return (
      <PageNotice
        title={translate(locale, 'ui.taskBacklogList.selectProduct')}
        description={translate(locale, 'ui.taskBacklogList.selectProductBeforeOpening')}
        variant="empty"
      />
    );

  const selectSection = (sectionId: string) => changeView('section', sectionId);
  const renderTab = () => {
    switch (view.tab) {
      case 'backlog':
        return (
          <PlanningTab
            productId={currentProductId}
            view={view}
            changeView={changeView}
            onClearFilters={clearFilters}
            sections={planningSections}
            columns={columns}
            today={today}
            planningGroups={planningGroups}
            expandedSections={expandedSections}
            setExpandedSections={setExpandedSections}
            selection={selection}
            drag={drag}
            saving={saving}
            savingHintId={savingHintId}
            bulkProgress={bulkProgress}
            actions={planningActions}
            onOpenTask={openTask}
            onTaskCreated={reloadSprints}
            onStartSprint={lifecycle.startSprint}
            onCompleteSprint={lifecycle.openCompletion}
            onOpenSprint={openSprint}
          />
        );
      case 'epics':
        return <EpicOverview productId={currentProductId} columns={columns} locale={locale} canEdit />;
      case 'timeline':
        return (
          <SprintCalendarView
            theme={theme}
            locale={locale}
            sprintTargets={sprints}
            statusLabel={status => sprintStatusLabel(status, locale)}
            onCreateSprint={sprintDraft.open}
            onOpenSprint={openSprint}
            onScheduleSprint={setScheduledSprint}
          />
        );
      case 'insights':
        return (
          <InsightsTab
            productId={currentProductId}
            activeSprint={activeSprint}
            plannedSprintCount={plannedSprints.length}
            sections={sections}
            currentSection={currentSection}
            selectedSectionId={view.section}
            onSelectSection={selectSection}
            sectionTasks={sectionTasks.tasks}
            isDone={isDone}
            refreshVersion={refreshVersion}
          />
        );
      default:
        return (
          <SprintsTab
            productName={currentProduct}
            sections={sections}
            currentSection={currentSection}
            selectedSectionId={view.section}
            onSelectSection={selectSection}
            sectionTasks={sectionTasks}
            columns={columns}
            sprints={sprints}
            today={today}
            closure={sectionClosure}
            openTaskId={openTaskId}
            selection={selection}
            drag={drag}
            saving={saving}
            savingHintId={savingHintId}
            bulkProgress={bulkProgress}
            actions={sectionActions}
            onOpenTask={openTask}
            onAddToSprint={(task, sprintId) => void addToSprint(task, sprintId)}
            onRemoveFromSprint={(task, sprintId) => void removeFromSprint(task, sprintId)}
            onPlanSprint={sprintDraft.open}
            onStartSprint={lifecycle.startSprint}
            onCompleteSprint={lifecycle.openCompletion}
          />
        );
    }
  };

  const { completingSprint } = lifecycle;
  const nextSprints = completingSprint && findNextSprints(completingSprint, plannedSprints);

  return (
    <div ref={scrollRef} className={`enterprise-task-backlog h-full overflow-y-auto ${workspace.pageBg}`}>
      <p hidden id={savingHintId}>
        {sprintText('moveInProgress')}
      </p>
      <PageHeader
        theme={theme}
        breadcrumb={[
          currentProduct || translate(locale, 'ui.taskBacklogList.productSelected'),
          translate(locale, 'auto.taskBacklogPlanner_pageTitle'),
        ]}
        title={translate(locale, 'auto.taskBacklogPlanner_pageTitle')}
        meta={
          <>
            <EnterpriseMetaPill theme={theme} accent={Boolean(activeSprint)}>
              {activeSprint?.name ?? translate(locale, 'auto.taskBacklogPlanner_noActiveSprint')}
            </EnterpriseMetaPill>
            <EnterpriseMetaPill theme={theme}>
              {buildSprintPortfolioStats(sprints).planned} {translate(locale, 'ui.taskBacklogList.planned')}
            </EnterpriseMetaPill>
          </>
        }
        actions={
          <>
            <WorkspaceButton theme={theme} onClick={() => navigate('/crm/task-management')}>
              {translate(locale, 'ui.taskBacklogList.backBoard')}
            </WorkspaceButton>
            <WorkspaceButton theme={theme} variant="primary" onClick={sprintDraft.open}>
              {sprintText('plan')}
            </WorkspaceButton>
          </>
        }
      />
      <PageTabs
        theme={theme}
        activeId={view.tab}
        onChange={tabId => changeView('tab', TABS.find(tab => tab.id === tabId)?.id ?? 'backlog')}
        tabs={TABS.map(tab => ({ id: tab.id, label: translate(locale, tab.labelKey) }))}
      />
      {renderTab()}

      {sprintDraft.isOpen && <SprintDraftDialog productId={currentProductId} form={sprintDraft} />}

      {scheduledSprint && scheduledSprint.productId === currentProductId && (
        <SprintScheduleDialog
          key={`${scheduledSprint.productId}-${scheduledSprint.id}`}
          sprint={scheduledSprint}
          theme={theme}
          locale={locale}
          onClose={() => setScheduledSprint(null)}
          onSaved={() => {
            setScheduledSprint(null);
            reloadSprints();
            refreshTasks();
          }}
        />
      )}

      {completingSprint && nextSprints && completingSprint.productId === currentProductId && (
        <CompleteSprintDialog
          key={`${completingSprint.productId}-${completingSprint.id}`}
          sprint={completingSprint}
          nextSprint={nextSprints.suggested}
          nextSprints={nextSprints.candidates}
          theme={theme}
          locale={locale}
          isTaskCompleted={isDone}
          onClose={lifecycle.closeCompletion}
          onConfirm={lifecycle.confirmCompletion}
          onRefresh={lifecycle.refreshCompletion}
        />
      )}

      {openTaskId && (
        <TaskManagement embeddedMode embeddedTaskId={openTaskId} detailVariant="modal" onEmbeddedClose={closeTask} />
      )}
    </div>
  );
}

function PageNotice(props: Pick<React.ComponentProps<typeof EnterpriseState>, 'title' | 'description' | 'variant'>) {
  const { theme } = useTheme();
  return (
    <div className={`h-full ${getWorkspaceStyles(theme).pageBg}`}>
      <EnterpriseState {...props} />
    </div>
  );
}

export default TaskBacklogList;
