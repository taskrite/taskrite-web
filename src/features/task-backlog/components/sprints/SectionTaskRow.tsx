import React from 'react';
import { PriorityBars } from '@/components/ui/PriorityBars';
import UserAvatar from '@/components/ui/UserAvatar';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { workflowStatusLabel, type SprintItem, type TaskItem } from '@/features/task-management';
import { sanitizeDescriptionForPreview } from '@/features/task-management/utils/taskDisplay';
import { taskKey } from '@/features/task-management/utils/taskKey';
import { translate } from '@/i18n';
import type { TaskDrag } from '../../hooks/useTaskDrag';
import type { ProductColumn } from '../../types';
import { describeDueDate, dueUrgency, type DueUrgency } from '../../utils/dueDate';
import { findTaskColumn, isTaskDone, workflowTone } from '../../utils/taskWorkflow';
import { TASK_GRID } from './taskGrid';
import { TaskSprintsCell } from './TaskSprintsCell';

const ROW_TONES = {
  selected: 'bg-cyan-50/80 dark:bg-cyan-500/10',
  open: 'shadow-[inset_3px_0_0_rgba(59,130,246,0.95)] bg-blue-50/80 dark:bg-blue-500/10',
  idle: 'hover:bg-slate-50/90 dark:hover:bg-slate-800/45',
};
const POINT_TONES = {
  estimated:
    'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300',
  unset: 'border-slate-200 bg-slate-50 text-slate-400 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-500',
};
const DUE_TONES: Partial<Record<DueUrgency, string>> = {
  overdue: 'text-rose-700 dark:text-rose-300',
  soon: 'text-tr-warning-text',
};

function rowTone(selected: boolean, isOpen: boolean): string {
  if (selected) return ROW_TONES.selected;
  return isOpen ? ROW_TONES.open : ROW_TONES.idle;
}

export function SectionTaskRow({
  task,
  columns,
  sprints,
  today,
  isOpen,
  selected,
  onToggleSelected,
  drag,
  saving,
  savingHintId,
  onDrop,
  onOpen,
  onAddToSprint,
  onRemoveFromSprint,
}: {
  task: TaskItem;
  columns: ProductColumn[];
  sprints: SprintItem[];
  today: Date;
  isOpen: boolean;
  selected: boolean;
  onToggleSelected: () => void;
  drag: TaskDrag;
  saving: boolean;
  savingHintId: string;
  onDrop: () => void;
  onOpen: () => void;
  onAddToSprint: (sprintId: number) => void;
  onRemoveFromSprint: (sprintId: number) => void;
}) {
  const { locale } = useI18n();
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);
  const workflowStatus = findTaskColumn(task, columns)?.status ?? task.status;
  const urgency = dueUrgency(task.dueDate, isTaskDone(task, columns), today);

  return (
    <div
      draggable={!saving}
      onDragStart={event => {
        drag.start(task.id);
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', String(task.id));
      }}
      onDragOver={event => {
        if (drag.taskId) event.preventDefault();
      }}
      onDrop={event => {
        event.preventDefault();
        onDrop();
      }}
      onDragEnd={drag.end}
      className={`group grid min-w-[1000px] w-full ${TASK_GRID} gap-3 px-4 py-2 text-left transition ${drag.taskId === task.id ? 'opacity-55' : ''} ${rowTone(selected, isOpen)}`}
    >
      <div className="flex items-center gap-2">
        <span
          className={`cursor-grab text-lg leading-none ${workspace.textMuted}`}
          title={translate(locale, 'auto.taskBacklogPlanner_dragToReorder')}
        >
          ≡
        </span>
        <input
          type="checkbox"
          checked={selected}
          onClick={event => event.stopPropagation()}
          onChange={onToggleSelected}
          aria-label={translate(locale, 'auto.taskBacklogPlanner_selectTask', { id: task.id })}
          className="h-4 w-4 rounded border-slate-300"
        />
      </div>
      <div className="min-w-0">
        <button
          type="button"
          onClick={onOpen}
          className={`block w-full truncate text-left text-sm font-semibold ${workspace.textPrimary}`}
        >
          {task.title}
        </button>
        <div className={`mt-1 truncate text-xs ${workspace.textSecondary}`}>
          {taskKey(task.id)}
          {task.description && ` · ${sanitizeDescriptionForPreview(task.description)}`}
        </div>
        <span className="tr-status-pill" data-tone={workflowTone(workflowStatus)}>
          {workflowStatusLabel(workflowStatus, locale)}
        </span>
      </div>
      <div className="flex items-center">
        <span
          className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${task.storyPoints != null ? POINT_TONES.estimated : POINT_TONES.unset}`}
        >
          {task.storyPoints ?? translate(locale, 'ui.taskBacklogList.unset')}
        </span>
      </div>
      <div className="flex items-center">
        <span className="tr-priority" data-priority={task.priority}>
          <PriorityBars priority={task.priority} size={12} />
          {translate(locale, `taskManagement.${task.priority}`)}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <UserAvatar
          displayName={task.assignee || translate(locale, 'ui.taskBacklogList.unassigned8')}
          profileImageUrl={task.assigneeAvatarUrl ?? task.assigneeProfileImageUrl ?? null}
          size="sm"
          isDark={theme === 'dark'}
        />
        <div className={`min-w-0 truncate text-sm ${workspace.textSecondary}`}>
          {task.assignee || translate(locale, 'ui.taskBacklogList.unassigned9')}
        </div>
      </div>
      <div
        className={`flex items-center text-sm font-medium ${(urgency && DUE_TONES[urgency]) ?? workspace.textSecondary}`}
      >
        {describeDueDate(task.dueDate, urgency, locale)}
      </div>
      <TaskSprintsCell
        task={task}
        sprints={sprints}
        saving={saving}
        savingHintId={savingHintId}
        onAdd={onAddToSprint}
        onRemove={onRemoveFromSprint}
      />
    </div>
  );
}
