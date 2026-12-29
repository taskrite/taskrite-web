import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { SprintItem, TaskItem } from '@/features/task-management';
import { translate } from '@/i18n';
import { createSprintText } from '../../utils/backlogText';
import { getTaskSprintIds, toTaskSprints } from '../../utils/sprintMembership';
import { SELECT_FOCUS_RING } from '../controlStyles';

const VISIBLE_SPRINTS = 2;
const canReceiveTasks = (sprint: SprintItem) => sprint.status === 'active' || sprint.status === 'planned';

/** The sprints a task belongs to, each removable, and a menu to add it to another open sprint. */
export function TaskSprintsCell({
  task,
  sprints,
  saving,
  savingHintId,
  onAdd,
  onRemove,
}: {
  task: TaskItem;
  sprints: SprintItem[];
  saving: boolean;
  savingHintId: string;
  onAdd: (sprintId: number) => void;
  onRemove: (sprintId: number) => void;
}) {
  const { locale } = useI18n();
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);
  const sprintText = createSprintText(locale);
  const taskSprints = toTaskSprints(getTaskSprintIds(task), sprints);
  const targets = sprints.filter(
    sprint => canReceiveTasks(sprint) && !taskSprints.some(taskSprint => taskSprint.id === sprint.id),
  );

  return (
    <div className="flex flex-col items-start gap-1.5 py-0.5" onKeyDown={event => event.stopPropagation()}>
      <div className="flex max-w-[170px] flex-wrap gap-1.5">
        {taskSprints.length > 0 ? (
          taskSprints.slice(0, VISIBLE_SPRINTS).map(sprint => (
            <span
              key={sprint.id}
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-semibold ${workspace.badge}`}
            >
              <span className="max-w-[88px] truncate">{sprint.name}</span>
              <button
                type="button"
                onClick={event => {
                  event.stopPropagation();
                  onRemove(sprint.id);
                }}
                className={`inline-flex h-3.5 w-3.5 items-center justify-center rounded-full ${workspace.textMuted}`}
                aria-label={sprintText('removeFromSprint', { name: sprint.name })}
              >
                ×
              </button>
            </span>
          ))
        ) : (
          <span className={`text-xs ${workspace.textSecondary}`}>
            {translate(locale, 'ui.taskBacklogList.backlog5')}
          </span>
        )}
        {taskSprints.length > VISIBLE_SPRINTS && (
          <span className={`rounded-full border px-2 py-1 text-[11px] font-semibold ${workspace.badge}`}>
            +{taskSprints.length - VISIBLE_SPRINTS}
          </span>
        )}
      </div>
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- stops the click from also opening the task row; the summary and select inside stay keyboard operable. */}
      <details className="w-full max-w-[170px]" onClick={event => event.stopPropagation()}>
        <summary
          className={`cursor-pointer rounded px-2 py-1 text-[11px] font-semibold ${SELECT_FOCUS_RING} ${workspace.textSecondary}`}
        >
          {sprintText('addToSprint')}
        </summary>
        <select
          aria-label={sprintText('selectSprintToAdd')}
          aria-describedby={saving ? savingHintId : undefined}
          disabled={saving}
          value=""
          onClick={event => event.stopPropagation()}
          onChange={event => {
            if (event.target.value) onAdd(Number(event.target.value));
          }}
          className={`w-full rounded-lg px-2.5 py-1 text-[11px] font-semibold ${SELECT_FOCUS_RING} ${workspace.buttonPrimary}`}
        >
          <option value="">{translate(locale, 'ui.taskBacklogList.addSprint2')}</option>
          {targets.map(sprint => (
            <option key={sprint.id} value={sprint.id}>
              {sprint.name}
            </option>
          ))}
        </select>
      </details>
    </div>
  );
}
