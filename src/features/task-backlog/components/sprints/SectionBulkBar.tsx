import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { translate } from '@/i18n';
import type { TaskSelection } from '../../hooks/useTaskSelection';
import type { SprintSection } from '../../types';
import { createSprintText } from '../../utils/backlogText';
import { formatBulkProgress, type BulkMoveProgress } from '../../utils/bulkSprintMoves';
import { SELECT_FOCUS_RING } from '../controlStyles';

/** Actions for the ticked tasks of the open section; choosing a target moves them immediately. */
export function SectionBulkBar({
  targets,
  selection,
  progress,
  saving,
  savingHintId,
  onMove,
}: {
  targets: SprintSection[];
  selection: TaskSelection;
  progress: BulkMoveProgress | null;
  saving: boolean;
  /** Element that explains why the controls are disabled while a move is running. */
  savingHintId: string;
  onMove: (target: SprintSection) => void;
}) {
  const { locale } = useI18n();
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);
  return (
    <div className="flex flex-col gap-3 border-b px-4 py-3 sm:flex-row sm:items-center sm:justify-between border-slate-200 bg-slate-50/90 dark:border-slate-800 dark:bg-slate-950/70">
      <div className={`text-sm font-semibold ${workspace.textPrimary}`} role="status" aria-live="polite">
        {progress
          ? formatBulkProgress(progress, locale)
          : translate(locale, 'auto.taskBacklogPlanner_tasksSelected', { count: selection.taskIds.length })}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label={createSprintText(locale)('bulkMoveTarget')}
          aria-describedby={saving ? savingHintId : undefined}
          value=""
          disabled={saving}
          onChange={event => {
            const target = targets.find(section => section.id === event.target.value);
            if (target) onMove(target);
          }}
          className={`rounded-lg border px-3 py-2 text-xs font-semibold ${SELECT_FOCUS_RING} ${workspace.inputSoft}`}
        >
          <option value="">{translate(locale, 'auto.taskBacklogPlanner_moveTo')}</option>
          {targets.map(section => (
            <option key={section.id} value={section.id}>
              {section.title}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={saving}
          onClick={selection.clear}
          className={`rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-50 ${workspace.buttonSecondary}`}
        >
          {translate(locale, 'auto.taskBacklogPlanner_clear')}
        </button>
      </div>
    </div>
  );
}
