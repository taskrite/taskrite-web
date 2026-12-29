import React from 'react';
import CheckRounded from '@/components/icons/material/CheckRounded';
import DragIndicatorRounded from '@/components/icons/material/DragIndicatorRounded';
import KeyboardArrowDownRounded from '@/components/icons/material/KeyboardArrowDownRounded';
import KeyboardArrowUpRounded from '@/components/icons/material/KeyboardArrowUpRounded';
import { PriorityBars } from '@/components/ui/PriorityBars';
import UserAvatar from '@/components/ui/UserAvatar';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { workflowStatusLabel, type TaskItem } from '@/features/task-management';
import { parsePickerDate } from '@/features/task-management/utils/taskDisplay';
import { taskKey } from '@/features/task-management/utils/taskKey';
import { normalizeTaskTags } from '@/features/task-management/utils/taskTags';
import { translate } from '@/i18n';
import type { PlanningBoardActions } from '../../hooks/usePlanningBoardActions';
import type { TaskDrag } from '../../hooks/useTaskDrag';
import type { ProductColumn, SprintSection } from '../../types';
import { isTaskReady } from '../../utils/backlogReadiness';
import { createBoardText, createSprintText } from '../../utils/backlogText';
import { describeDueDate, dueUrgency, formatShortDate, type DueUrgency } from '../../utils/dueDate';
import { addedToSprintAt, isAddedAfterSprintStart, parseServerUtc } from '../../utils/sprintScope';
import { findTaskColumn, isTaskDone, workflowTone } from '../../utils/taskWorkflow';

const VISIBLE_TAGS = 3;
const DUE_TONES: Partial<Record<DueUrgency, string>> = { overdue: 'danger', soon: 'warning' };

type PlanningTaskRowProps = {
  task: TaskItem;
  section: SprintSection;
  /** The other sections of the board, offered in the "move" menu. */
  moveTargets: SprintSection[];
  /** Neighbours in the saved order; null when the section cannot be reordered right now. */
  neighbours: { previousId?: number; nextId?: number } | null;
  columns: ProductColumn[];
  today: Date;
  selected: boolean;
  onToggleSelected: () => void;
  onOpen: () => void;
  drag: TaskDrag;
  /** Drag handles only work in the manual order. */
  manualOrder: boolean;
  saving: boolean;
  actions: Pick<PlanningBoardActions, 'reorder' | 'moveFromMenu' | 'dropOnSection'>;
};

export function PlanningTaskRow({
  task,
  section,
  moveTargets,
  neighbours,
  columns,
  today,
  selected,
  onToggleSelected,
  onOpen,
  drag,
  manualOrder,
  saving,
  actions,
}: PlanningTaskRowProps) {
  const { locale } = useI18n();
  const { theme } = useTheme();
  const sprintText = createSprintText(locale);
  const done = isTaskDone(task, columns);
  const workflowStatus = findTaskColumn(task, columns)?.status ?? task.status;
  const rowKey = `${section.id}:${task.id}`;

  const handleDragStart = (event: React.DragEvent) => {
    if (!manualOrder) {
      event.preventDefault();
      return;
    }
    drag.start(task.id, section.id);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', String(task.id));
  };
  const handleDragOver = (event: React.DragEvent) => {
    if (!drag.taskId || saving) return;
    const withinSection = drag.sourceSectionRef.current === section.id;
    if (withinSection && (!neighbours || drag.taskId === task.id)) return;
    event.preventDefault();
    drag.setOverRowKey(rowKey);
  };
  const handleDrop = (event: React.DragEvent) => {
    event.preventDefault();
    event.stopPropagation();
    void actions.dropOnSection(section, task.id);
  };

  return (
    <div
      draggable={false}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      onDragEnd={drag.end}
      data-drop-row={drag.overRowKey === rowKey || undefined}
      data-selected={selected || undefined}
      data-done={done || undefined}
      data-dragging={drag.taskId === task.id || undefined}
      className="enterprise-task-backlog-row sprint-planning-row backlog-row"
    >
      <div className="backlog-row-handle">
        <span
          aria-hidden="true"
          draggable={!saving && manualOrder}
          className="backlog-row-grip"
          data-disabled={!manualOrder || undefined}
          title={translate(
            locale,
            manualOrder ? 'auto.taskBacklogPlanner_dragToReorder' : 'auto.taskBacklogPlanner_manualSortRequired',
          )}
        >
          <DragIndicatorRounded fontSize="inherit" />
        </span>
        <button
          type="button"
          aria-label={translate(locale, 'auto.taskBacklogPlanner_selectTask', { id: task.id })}
          onClick={event => {
            event.stopPropagation();
            onToggleSelected();
          }}
          aria-pressed={selected}
          className="backlog-row-check"
        >
          {selected ? <CheckRounded fontSize="inherit" aria-hidden="true" /> : null}
          <span className="sr-only">{translate(locale, 'auto.taskBacklogPlanner_select')}</span>
        </button>
      </div>

      <span className="backlog-row-key">{taskKey(task.id)}</span>
      <button type="button" onClick={onOpen} className="backlog-row-title" title={task.title}>
        <span className="sprint-task-title">{task.title}</span>
        <AddedLateBadge task={task} section={section} />
        {/* Only the positive state gets a chip: "not ready" on most rows would be noise. The filter finds the rest. */}
        {!done && isTaskReady(task) && (
          <span className="backlog-row-tag backlog-row-ready" title={translate(locale, 'ui.backlogReadiness.hint')}>
            {translate(locale, 'ui.backlogReadiness.readyBadge')}
          </span>
        )}
        <TaskTags tags={normalizeTaskTags(task.tags)} />
      </button>
      <span className="backlog-row-status">
        <span className="tr-status-pill" data-tone={workflowTone(workflowStatus)}>
          {workflowStatusLabel(workflowStatus, locale)}
        </span>
      </span>
      <span className="backlog-row-priority">
        <span className="tr-priority" data-priority={task.priority}>
          <PriorityBars priority={task.priority} size={12} />
          {translate(locale, `taskManagement.${task.priority}`)}
        </span>
      </span>
      <DueDateCell task={task} done={done} today={today} />
      <span
        className="backlog-row-points"
        data-empty={task.storyPoints == null || undefined}
        title={
          task.storyPoints != null
            ? `${task.storyPoints} SP`
            : translate(locale, 'auto.taskBacklogPlanner_noStoryPoints')
        }
      >
        {task.storyPoints != null ? task.storyPoints : '–'}
      </span>
      <span className="backlog-row-assignee">
        {task.assignee ? (
          <UserAvatar
            displayName={task.assignee}
            profileImageUrl={task.assigneeAvatarUrl ?? task.assigneeProfileImageUrl ?? null}
            size="xs"
            isDark={theme === 'dark'}
          />
        ) : (
          <span className="tr-avatar-empty" aria-hidden="true" />
        )}
        <span className={task.assignee ? '' : 'backlog-row-muted'}>{task.assignee || sprintText('unassigned')}</span>
      </span>
      <div className="sprint-row-actions backlog-row-actions">
        {neighbours && (neighbours.previousId != null || neighbours.nextId != null) && (
          <span className="sprint-order-buttons">
            <button
              type="button"
              aria-label={sprintText('up')}
              disabled={neighbours.previousId == null}
              onClick={() => void actions.reorder(section.id, task.id, neighbours.previousId!)}
            >
              <KeyboardArrowUpRounded fontSize="inherit" />
            </button>
            <button
              type="button"
              aria-label={sprintText('down')}
              disabled={neighbours.nextId == null}
              onClick={() => void actions.reorder(section.id, task.id, neighbours.nextId!)}
            >
              <KeyboardArrowDownRounded fontSize="inherit" />
            </button>
          </span>
        )}
        {moveTargets.length > 0 && (
          <select
            aria-label={sprintText('moveTask')}
            value=""
            disabled={saving}
            onChange={event => {
              const target = moveTargets.find(item => item.id === event.target.value);
              if (target) void actions.moveFromMenu(task, section, target);
            }}
          >
            <option value="">{sprintText('moveTask')}</option>
            {moveTargets.map(target => (
              <option key={target.id} value={target.id}>
                {target.title}
              </option>
            ))}
          </select>
        )}
      </div>
    </div>
  );
}

/** Marks work that joined a running or finished sprint after its first day. */
function AddedLateBadge({ task, section }: { task: TaskItem; section: SprintSection }) {
  const { locale } = useI18n();
  if (!section.sprint || !isAddedAfterSprintStart(task, section.sprint)) return null;
  const addedAt = parseServerUtc(addedToSprintAt(task, section.sprint.id) ?? '');
  return (
    <span
      className="backlog-row-tag backlog-row-added-late"
      title={translate(locale, 'ui.sprintScope.addedLateTitle', {
        date: addedAt ? formatShortDate(addedAt, locale) : '',
      })}
    >
      {translate(locale, 'ui.sprintScope.addedLate')}
    </span>
  );
}

function TaskTags({ tags }: { tags: string[] }) {
  const { locale } = useI18n();
  if (tags.length === 0) return null;
  return (
    <span
      className="backlog-row-tags"
      aria-label={`${translate(locale, 'ui.taskEditorModal.tags')}: ${tags.join(', ')}`}
    >
      {tags.slice(0, VISIBLE_TAGS).map(tag => (
        <span key={tag} className="backlog-row-tag" aria-hidden="true">
          #{tag}
        </span>
      ))}
      {tags.length > VISIBLE_TAGS && (
        <span className="backlog-row-tag" aria-hidden="true">
          +{tags.length - VISIBLE_TAGS}
        </span>
      )}
    </span>
  );
}

function DueDateCell({ task, done, today }: { task: TaskItem; done: boolean; today: Date }) {
  const { locale } = useI18n();
  if (!task.dueDate)
    return (
      <span className="backlog-row-due">
        <span className="backlog-row-muted" aria-hidden="true">
          —
        </span>
        <span className="sr-only">{createBoardText(locale)('noDue')}</span>
      </span>
    );
  const urgency = dueUrgency(task.dueDate, done, today);
  const label = describeDueDate(task.dueDate, urgency, locale);
  const due = parsePickerDate(task.dueDate);
  return (
    <span className="backlog-row-due" data-tone={urgency && !done ? DUE_TONES[urgency] : undefined} title={label}>
      <span aria-hidden="true">{due ? formatShortDate(due, locale) : ''}</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}
