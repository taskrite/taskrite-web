import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { translate } from '@/i18n';
import type { TaskSelection } from '../../hooks/useTaskSelection';
import type { SprintSection } from '../../types';
import { createBoardText, createSprintText } from '../../utils/backlogText';
import type { BulkMoveProgress } from '../../utils/bulkSprintMoves';
import { SELECT_FOCUS_RING } from '../controlStyles';

/** Floating bar for the ticked tasks: choose a target section and move them all. */
export function PlanningBulkBar({
  selection,
  sections,
  progress,
  saving,
  savingHintId,
  onMove,
}: {
  selection: TaskSelection;
  sections: SprintSection[];
  progress: BulkMoveProgress | null;
  saving: boolean;
  /** Element that explains why the controls are disabled while a move is running. */
  savingHintId: string;
  onMove: (target: SprintSection) => void;
}) {
  const { locale } = useI18n();
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);
  const count = selection.taskIds.length;
  const selectedText = translate(
    locale,
    count === 1 ? 'auto.taskBacklogPlanner_taskSelected' : 'auto.taskBacklogPlanner_tasksSelected',
    { count },
  );
  const moveSelection = () => {
    const target = sections.find(section => section.id === selection.targetSectionId);
    if (target) onMove(target);
  };

  return (
    <div
      className={`backlog-bulk-bar fixed inset-x-3 bottom-3 z-40 flex flex-col gap-3 rounded-md border px-4 py-3 shadow-lg sm:inset-x-auto sm:right-6 sm:w-[min(820px,calc(100vw-3rem))] sm:flex-row sm:items-center sm:justify-between border-cyan-200 bg-cyan-50 text-slate-900 dark:border-cyan-500/30 dark:bg-slate-950 dark:text-slate-100`}
    >
      <div className="text-sm font-semibold" role="status" aria-live="polite">
        {progress ? createBoardText(locale)('bulkProgress', { ...progress }) : selectedText}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label={createSprintText(locale)('bulkMoveTarget')}
          aria-describedby={saving ? savingHintId : undefined}
          value={selection.targetSectionId ?? ''}
          disabled={saving}
          onChange={event => selection.setTargetSectionId(event.target.value || null)}
          className={`h-9 rounded-md border px-3 text-sm ${SELECT_FOCUS_RING} ${workspace.inputSoft}`}
        >
          <option value="">{translate(locale, 'auto.taskBacklogPlanner_moveToSprint')}</option>
          {sections
            .filter(section => section.status !== 'completed')
            .map(section => (
              <option key={section.id} value={section.id}>
                {section.title}
              </option>
            ))}
        </select>
        <button
          type="button"
          disabled={!selection.targetSectionId || saving}
          onClick={moveSelection}
          className={`rounded-md border px-3 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${workspace.buttonSecondary}`}
        >
          {translate(locale, 'auto.taskBacklogPlanner_move')}
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={selection.clear}
          className={`rounded-md border px-3 py-2 text-sm font-semibold disabled:opacity-50 ${workspace.buttonSecondary}`}
        >
          {translate(locale, 'auto.taskBacklogPlanner_clear')}
        </button>
      </div>
    </div>
  );
}
