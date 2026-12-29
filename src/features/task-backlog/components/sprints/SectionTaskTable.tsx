import React from 'react';
import EnterpriseState from '@/components/feedback/EnterpriseState';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { SprintItem, TaskItem } from '@/features/task-management';
import { translate } from '@/i18n';
import type { SectionTaskState } from '../../hooks/useBacklogTaskState';
import type { SectionTaskActions } from '../../hooks/useSectionTaskActions';
import type { TaskDrag } from '../../hooks/useTaskDrag';
import type { TaskSelection } from '../../hooks/useTaskSelection';
import type { ProductColumn, SprintSection } from '../../types';
import type { BulkMoveProgress } from '../../utils/bulkSprintMoves';
import { SectionBulkBar } from './SectionBulkBar';
import { SectionTaskPager } from './SectionTaskPager';
import { SectionTaskRow } from './SectionTaskRow';
import { TASK_GRID } from './taskGrid';

const HEAD_CLASS = `grid min-w-[1000px] ${TASK_GRID} gap-3 border-b px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.14em] border-slate-200/90 bg-slate-50/90 text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-500`;
const BODY_CLASS = 'divide-y divide-slate-200/90 bg-white/95 dark:divide-slate-800 dark:bg-slate-900/50';

const LOADING_ROWS = [0, 1, 2, 3, 4, 5];
/** Placeholder sizes per column, close to the real content so the table does not jump. */
const LOADING_CELLS = [
  { id: 'select', size: 'h-4 rounded w-4' },
  { id: 'title', size: 'h-4 rounded w-3/4' },
  { id: 'points', size: 'h-4 rounded w-6' },
  { id: 'priority', size: 'h-4 rounded w-10' },
  { id: 'assignee', size: 'h-8 rounded w-20' },
  { id: 'due', size: 'h-4 rounded w-24' },
  { id: 'sprint', size: 'h-4 rounded w-24' },
];

export type SectionTaskTableProps = {
  sections: SprintSection[];
  currentSection: SprintSection;
  sectionTasks: SectionTaskState;
  columns: ProductColumn[];
  sprints: SprintItem[];
  today: Date;
  /** Task whose detail is open. */
  openTaskId: number | null;
  selection: TaskSelection;
  drag: TaskDrag;
  saving: boolean;
  savingHintId: string;
  bulkProgress: BulkMoveProgress | null;
  actions: SectionTaskActions;
  onOpenTask: (task: TaskItem) => void;
  onAddToSprint: (task: TaskItem, sprintId: number) => void;
  onRemoveFromSprint: (task: TaskItem, sprintId: number) => void;
};

/** The tasks of the open section, one page at a time. */
export function SectionTaskTable({
  sections,
  currentSection,
  sectionTasks,
  columns,
  sprints,
  today,
  openTaskId,
  selection,
  drag,
  saving,
  savingHintId,
  bulkProgress,
  actions,
  onOpenTask,
  onAddToSprint,
  onRemoveFromSprint,
}: SectionTaskTableProps) {
  const { locale } = useI18n();
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);
  const { tasks, loading } = sectionTasks;

  if (loading) return <LoadingTable />;
  if (tasks.length === 0)
    return (
      <div className="px-2 pt-1">
        <EnterpriseState
          title={translate(locale, 'ui.taskBacklogList.noTasks2')}
          description={translate(locale, 'ui.taskBacklogList.noTasksWereFound2')}
          variant="empty"
          compact
        />
      </div>
    );

  return (
    <div className={`overflow-x-auto rounded-md border ${workspace.border}`}>
      <div className={HEAD_CLASS}>
        <span>
          <input
            type="checkbox"
            aria-label={translate(locale, 'auto.taskBacklogPlanner_selectAllLoadedTasks')}
            checked={selection.taskIds.length === tasks.length}
            onChange={event => selection.setTaskIds(event.target.checked ? tasks.map(task => task.id) : [])}
            className="h-4 w-4 rounded border-slate-300"
          />
        </span>
        <span>{translate(locale, 'ui.taskBacklogList.title2')}</span>
        <span>SP</span>
        <span>{translate(locale, 'ui.taskBacklogList.priority2')}</span>
        <span>{translate(locale, 'ui.taskBacklogList.assignee3')}</span>
        <span>{translate(locale, 'ui.taskBacklogList.dueDate3')}</span>
        <span>{translate(locale, 'ui.taskBacklogList.sprint3')}</span>
      </div>
      {selection.taskIds.length > 0 && (
        <SectionBulkBar
          targets={sections.filter(section => section.status !== 'completed' && section.id !== currentSection.id)}
          selection={selection}
          progress={bulkProgress}
          saving={saving}
          savingHintId={savingHintId}
          onMove={target => void actions.moveSelected(target)}
        />
      )}
      <div className={BODY_CLASS}>
        {tasks.map(task => (
          <SectionTaskRow
            key={task.id}
            task={task}
            columns={columns}
            sprints={sprints}
            today={today}
            isOpen={openTaskId === task.id}
            selected={selection.taskIds.includes(task.id)}
            onToggleSelected={() => selection.toggle(task.id)}
            drag={drag}
            saving={saving}
            savingHintId={savingHintId}
            onDrop={() => void actions.dropOnTask(task.id)}
            onOpen={() => onOpenTask(task)}
            onAddToSprint={sprintId => onAddToSprint(task, sprintId)}
            onRemoveFromSprint={sprintId => onRemoveFromSprint(task, sprintId)}
          />
        ))}
      </div>
      <SectionTaskPager sectionTasks={sectionTasks} />
    </div>
  );
}

function LoadingTable() {
  const { locale } = useI18n();
  const { theme } = useTheme();
  return (
    <div className="px-2 pt-1">
      <div className={`overflow-x-auto rounded-md border ${getWorkspaceStyles(theme).border}`}>
        <div className={HEAD_CLASS}>
          <span />
          <span>{translate(locale, 'ui.taskBacklogList.title')}</span>
          <span>SP</span>
          <span>{translate(locale, 'ui.taskBacklogList.priority')}</span>
          <span>{translate(locale, 'ui.taskBacklogList.assignee2')}</span>
          <span>{translate(locale, 'ui.taskBacklogList.dueDate2')}</span>
          <span>{translate(locale, 'ui.taskBacklogList.sprint2')}</span>
        </div>
        <div className={BODY_CLASS}>
          {LOADING_ROWS.map(row => (
            <div key={row} className={`grid min-w-[1000px] ${TASK_GRID} gap-3 px-4 py-3`}>
              {LOADING_CELLS.map(cell => (
                <div key={cell.id} className={`bg-slate-200/60 dark:bg-slate-800/60 ${cell.size}`} />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
