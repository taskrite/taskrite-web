import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { TaskItem } from '@/features/task-management';
import { translate } from '@/i18n';
import type { PlanningGroupState } from '../../hooks/useBacklogTaskState';
import type { ChangeBacklogView } from '../../hooks/useBacklogViewState';
import type { PlanningBoardActions } from '../../hooks/usePlanningBoardActions';
import type { TaskDrag } from '../../hooks/useTaskDrag';
import type { TaskSelection } from '../../hooks/useTaskSelection';
import type { ProductColumn, SprintSection } from '../../types';
import type { BacklogQueryState } from '../../utils/backlogNavigationState';
import { isBacklogSection } from '../../utils/backlogSections';
import { createBoardText, createSprintText } from '../../utils/backlogText';
import type { BulkMoveProgress } from '../../utils/bulkSprintMoves';
import { filterTasks, hidesTasks } from '../../utils/taskFilters';
import { isTaskDone } from '../../utils/taskWorkflow';
import { PlanningBulkBar } from './PlanningBulkBar';
import { PlanningFilterBar } from './PlanningFilterBar';
import { PlanningSection, type SprintCommands } from './PlanningSection';

type PlanningTabProps = SprintCommands & {
  productId: number;
  view: BacklogQueryState;
  changeView: ChangeBacklogView;
  onClearFilters: () => void;
  sections: SprintSection[];
  columns: ProductColumn[];
  today: Date;
  planningGroups: PlanningGroupState;
  expandedSections: Record<string, boolean>;
  setExpandedSections: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  selection: TaskSelection;
  drag: TaskDrag;
  saving: boolean;
  savingHintId: string;
  bulkProgress: BulkMoveProgress | null;
  actions: PlanningBoardActions;
  onOpenTask: (task: TaskItem) => void;
  onTaskCreated: () => void;
};

/** The planning board: running and planned sprints above the backlog, with drag and drop between them. */
export function PlanningTab({
  productId,
  view,
  changeView,
  onClearFilters,
  sections,
  columns,
  today,
  planningGroups,
  expandedSections,
  setExpandedSections,
  selection,
  drag,
  saving,
  savingHintId,
  bulkProgress,
  actions,
  onOpenTask,
  onTaskCreated,
  onStartSprint,
  onCompleteSprint,
  onOpenSprint,
}: PlanningTabProps) {
  const { locale } = useI18n();
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);
  const boardText = createBoardText(locale);
  const { tasks: groupTasks, totals, loading } = planningGroups;
  const manualOrder = view.sort === 'manual';
  const filtered = hidesTasks(view);
  const hasSelection = selection.taskIds.length > 0;
  const setAllExpanded = (expanded: boolean) =>
    setExpandedSections(Object.fromEntries(sections.map(section => [section.id, expanded])));

  return (
    <div className="px-4 py-4 sm:px-6 lg:px-8">
      <div className={`mx-auto max-w-[1600px] space-y-4 ${hasSelection ? 'pb-40 sm:pb-24' : ''}`}>
        <PlanningFilterBar view={view} changeView={changeView} onClear={onClearFilters} />

        {hasSelection ? (
          <PlanningBulkBar
            selection={selection}
            sections={sections}
            progress={bulkProgress}
            saving={saving}
            savingHintId={savingHintId}
            onMove={target => void actions.moveSelected(target)}
          />
        ) : null}

        <div className="sprint-planning-groups">
          {sections.some(section => !actions.canReorder(section.id)) && !loading && (
            <p className={`text-xs ${workspace.textSecondary}`}>
              {manualOrder
                ? createSprintText(locale)('sortHint')
                : translate(locale, 'auto.taskBacklogPlanner_manualSortRequired')}
            </p>
          )}
          <div className="backlog-board">
            <div className="backlog-board-head">
              <span>
                {boardText('boardSummary', {
                  sprints: sections.filter(section => !isBacklogSection(section)).length,
                  tasks: sections.reduce(
                    (sum, section) => sum + (totals[section.id] ?? groupTasks[section.id]?.length ?? 0),
                    0,
                  ),
                })}
              </span>
              <div className="backlog-board-tools">
                <button type="button" onClick={() => setAllExpanded(true)}>
                  {boardText('expandAll')}
                </button>
                <button type="button" onClick={() => setAllExpanded(false)}>
                  {boardText('collapseAll')}
                </button>
              </div>
            </div>
            <div className="backlog-columns" aria-hidden="true">
              <span />
              <span>{boardText('columnKey')}</span>
              <span>{boardText('columnTask')}</span>
              <span>{boardText('columnStatus')}</span>
              <span>{boardText('columnPriority')}</span>
              <span>{boardText('columnDue')}</span>
              <span>{boardText('columnPoints')}</span>
              <span>{boardText('columnAssignee')}</span>
              <span />
            </div>
            {sections.map(section => {
              const tasks = groupTasks[section.id] ?? [];
              return (
                <PlanningSection
                  key={section.id}
                  productId={productId}
                  section={section}
                  sections={sections}
                  tasks={tasks}
                  visibleTasks={filterTasks(tasks, view, task => isTaskDone(task, columns))}
                  loadedTotal={totals[section.id]}
                  loading={loading}
                  expandedByUser={expandedSections[section.id]}
                  onToggleExpanded={expanded =>
                    setExpandedSections(current => ({ ...current, [section.id]: expanded }))
                  }
                  filtered={filtered}
                  manualOrder={manualOrder}
                  columns={columns}
                  today={today}
                  selection={selection}
                  drag={drag}
                  saving={saving}
                  actions={actions}
                  onOpenTask={onOpenTask}
                  onTaskCreated={onTaskCreated}
                  onStartSprint={onStartSprint}
                  onCompleteSprint={onCompleteSprint}
                  onOpenSprint={onOpenSprint}
                />
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
