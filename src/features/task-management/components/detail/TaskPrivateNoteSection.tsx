import { translate } from '@/i18n';
import React from 'react';
import type { TaskDetailDrawerProps } from './TaskDetailDrawer';
export default function TaskPrivateNoteSection(props: TaskDetailDrawerProps) {
  const { locale, taskNote, loadingTaskNote, savingTaskNote, isTaskNoteDirty, onTaskNoteChange, onSaveTaskNote } =
    props;
  const _tr = locale.startsWith('tr');
  return (
    <details className="task-private-note">
      <summary>
        <span>{translate(locale, 'ui.taskPrivateNoteSection.privateWorkNote')}</span>
        <span className="task-muted">
          {loadingTaskNote
            ? translate(locale, 'ui.taskPrivateNoteSection.loading')
            : isTaskNoteDirty
              ? translate(locale, 'ui.taskPrivateNoteSection.unsaved')
              : translate(locale, 'ui.taskPrivateNoteSection.onlyVisible')}
        </span>
      </summary>
      <div className="task-private-note-body">
        <textarea
          aria-label={translate(locale, 'ui.taskPrivateNoteSection.privateWorkNote')}
          value={taskNote}
          disabled={loadingTaskNote || savingTaskNote}
          onChange={event => onTaskNoteChange(event.target.value)}
          rows={3}
          placeholder={translate(locale, 'ui.taskPrivateNoteSection.leaveNoteYourself')}
        />
        <div className="flex justify-end">
          <button
            className="task-primary-button"
            type="button"
            disabled={!isTaskNoteDirty || loadingTaskNote || savingTaskNote}
            onClick={onSaveTaskNote}
          >
            {savingTaskNote
              ? translate(locale, 'ui.taskPrivateNoteSection.saving')
              : translate(locale, 'ui.taskPrivateNoteSection.saveNote')}
          </button>
        </div>
      </div>
    </details>
  );
}
