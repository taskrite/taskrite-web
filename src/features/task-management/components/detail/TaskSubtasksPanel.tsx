import { translateFor } from '@/i18n';
import React from 'react';
import type { SubTask } from '../../types';
type TaskSubtasksPanelProps = {
  subtasks: SubTask[];
  loadingSubtasks: boolean;
  newSubTaskTitle: string;
  completedSubtasksCount: number;
  remainingSubtasksCount: number;
  subtaskCompletionPercent: number;
  locale: string;
  theme: string | boolean;
  t: (key: string) => string;
  onNewSubTaskTitleChange: (title: string) => void;
  onAddSubTask: () => void;
  onToggleSubTask: (subtask: SubTask) => void;
  onEditSubTask?: (subtask: SubTask, title: string) => Promise<boolean>;
  onDeleteSubTask: (subtaskId: number) => void;
};

export default function TaskSubtasksPanel(props: TaskSubtasksPanelProps) {
  const {
    subtasks,
    loadingSubtasks,
    locale,
    t,
    newSubTaskTitle,
    onNewSubTaskTitleChange,
    onAddSubTask,
    onToggleSubTask,
    onDeleteSubTask,
    onEditSubTask,
  } = props;
  const tr = locale.startsWith('tr');
  const visibleSubtasks = React.useMemo(() => {
    return subtasks.reduce<SubTask[]>((items, subtask) => {
      const subtaskId = Number(subtask.id);
      const existingIndex =
        !Number.isNaN(subtaskId) && subtaskId > 0
          ? items.findIndex(item => Number(item.id) === subtaskId)
          : items.findIndex(
              item =>
                Number(item.taskId) === Number(subtask.taskId) &&
                item.title.trim().toLowerCase() === subtask.title.trim().toLowerCase(),
            );

      if (existingIndex >= 0) {
        const nextItems = [...items];
        nextItems[existingIndex] = { ...nextItems[existingIndex], ...subtask };
        return nextItems;
      }

      return [...items, subtask];
    }, []);
  }, [subtasks]);
  const visibleCompletedCount = visibleSubtasks.filter(subtask => subtask.isCompleted).length;
  const visibleCompletionPercent =
    visibleSubtasks.length > 0 ? Math.round((visibleCompletedCount / visibleSubtasks.length) * 100) : 0;

  return (
    <div className="task-checklist">
      <div className="task-checklist-progress">
        <span>
          {visibleCompletedCount} / {visibleSubtasks.length} {translateFor(tr, 'ui.taskSubtasksPanel.complete')}
        </span>
        <span>{visibleCompletionPercent}%</span>
      </div>
      <div
        className="task-mini-progress"
        role="progressbar"
        aria-label={translateFor(tr, 'ui.taskSubtasksPanel.subtaskProgress')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={visibleCompletionPercent}
      >
        <i style={{ width: `${visibleCompletionPercent}%` }} />
      </div>
      {loadingSubtasks ? (
        <p className="task-muted py-4" role="status">
          {t('taskManagement.loadingText')}
        </p>
      ) : visibleSubtasks.length === 0 ? (
        <p className="task-muted py-4">{translateFor(tr, 'ui.taskSubtasksPanel.breakWorkIntoSmaller')}</p>
      ) : (
        <ul className="task-checklist-items">
          {visibleSubtasks.map(subtask => (
            <SubtaskRow
              key={subtask.id}
              subtask={subtask}
              tr={tr}
              onToggle={onToggleSubTask}
              onDelete={onDeleteSubTask}
              onEdit={onEditSubTask}
            />
          ))}
        </ul>
      )}
      <form
        className="task-checklist-add"
        onSubmit={event => {
          event.preventDefault();
          if (newSubTaskTitle.trim()) onAddSubTask();
        }}
      >
        <span aria-hidden="true">＋</span>
        <input
          aria-label={t('taskManagement.newSubtaskPlaceholder')}
          placeholder={t('taskManagement.newSubtaskPlaceholder')}
          value={newSubTaskTitle}
          maxLength={120}
          onChange={event => onNewSubTaskTitleChange(event.target.value)}
        />
        <button type="submit" className="task-primary-button" disabled={!newSubTaskTitle.trim()}>
          {t('taskManagement.addBtn')}
        </button>
      </form>
    </div>
  );
}
function SubtaskRow({
  subtask,
  tr,
  onToggle,
  onDelete,
  onEdit,
}: {
  subtask: SubTask;
  tr: boolean;
  onToggle: (subtask: SubTask) => void;
  onDelete: (id: number) => void;
  onEdit?: (subtask: SubTask, title: string) => Promise<boolean>;
}) {
  const [editing, setEditing] = React.useState(false);
  const [title, setTitle] = React.useState(subtask.title);
  const [saving, setSaving] = React.useState(false);
  React.useEffect(() => setTitle(subtask.title), [subtask.title]);
  return (
    <li className="task-checklist-row">
      <input
        type="checkbox"
        checked={subtask.isCompleted}
        onChange={() => onToggle(subtask)}
        aria-label={`${translateFor(tr, 'ui.taskSubtasksPanel.completeReopen')}: ${subtask.title}`}
        disabled={saving}
      />
      {editing ? (
        <form
          className="task-checklist-edit"
          onSubmit={async event => {
            event.preventDefault();
            if (!title.trim() || !onEdit || saving) return;
            setSaving(true);
            try {
              if (await onEdit(subtask, title)) setEditing(false);
            } finally {
              setSaving(false);
            }
          }}
        >
          <input
            autoFocus
            aria-label={translateFor(tr, 'ui.taskSubtasksPanel.subtaskTitle')}
            value={title}
            maxLength={120}
            disabled={saving}
            onChange={event => setTitle(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Escape') {
                event.stopPropagation();
                setEditing(false);
                setTitle(subtask.title);
              }
            }}
          />
          <button type="submit" className="task-property-link" disabled={saving || !title.trim()}>
            {saving ? '…' : translateFor(tr, 'ui.taskSubtasksPanel.save')}
          </button>
          <button
            type="button"
            className="task-muted"
            disabled={saving}
            onClick={() => {
              setEditing(false);
              setTitle(subtask.title);
            }}
          >
            {translateFor(tr, 'ui.taskSubtasksPanel.cancel')}
          </button>
        </form>
      ) : (
        <>
          <span className={subtask.isCompleted ? 'task-subtask-completed' : ''}>{subtask.title}</span>
          {onEdit && (
            <button
              type="button"
              className="task-row-action"
              onClick={() => setEditing(true)}
              aria-label={`${translateFor(tr, 'ui.taskSubtasksPanel.edit')}: ${subtask.title}`}
            >
              ✎
            </button>
          )}
          <button
            type="button"
            className="task-row-action"
            onClick={() => onDelete(subtask.id)}
            aria-label={`${translateFor(tr, 'ui.taskSubtasksPanel.delete')}: ${subtask.title}`}
          >
            ✕
          </button>
        </>
      )}
    </li>
  );
}
