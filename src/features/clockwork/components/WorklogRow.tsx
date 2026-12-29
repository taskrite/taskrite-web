import React from 'react';
import clsx from 'clsx';
import { WorkspaceBadge } from '@/components/ui/WorkspaceUI';
import { useI18n } from '@/context/LanguageContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { taskKey } from '@/features/task-management/utils/taskKey';
import type { Task, ThemeMode, TimeEntry } from '../types';
import { isClockworkBillable } from '../utils/model';
import { formatClock } from '../utils/workload';
import { WorklogMenu, type WorklogActions } from './WorklogMenu';

export function WorklogRow({
  theme,
  entry,
  task,
  categoryLabel,
  canEdit,
  ...actions
}: WorklogActions & {
  theme: ThemeMode;
  entry: TimeEntry;
  task?: Task;
  categoryLabel: string;
  canEdit: boolean;
}) {
  const workspace = getWorkspaceStyles(theme);
  const { t } = useI18n();
  // A worklog without a task (e.g. a meeting) is titled by its note, so the row never starts with a blank.
  const taskTitle = task?.title || entry.task;
  const title = taskTitle || entry.notes || t('clockworkWave.noTask');
  const untitled = !taskTitle && !entry.notes;
  const billable = isClockworkBillable(entry);

  return (
    <div className="clockwork-log-row">
      <div className="clockwork-log-time">
        {entry.startTime && entry.endTime ? (
          `${entry.startTime}–${entry.endTime}`
        ) : (
          <span className="clockwork-log-time-empty" title={t('clockworkWave.noTimeRange')}>
            —<span className="sr-only">{t('clockworkWave.noTimeRange')}</span>
          </span>
        )}
      </div>
      <div className="clockwork-log-main min-w-0">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {entry.taskId ? (
            <button
              type="button"
              className="clockwork-task-key"
              onClick={actions.onOpenTask}
              aria-label={t('clockworkWave.openTaskKey', { key: taskKey(entry.taskId) })}
            >
              {taskKey(entry.taskId)}
            </button>
          ) : null}
          <button
            type="button"
            onClick={actions.onOpen}
            title={title}
            className={clsx(
              'min-w-0 truncate text-left text-sm font-semibold hover:underline',
              untitled ? workspace.textSecondary : workspace.textPrimary,
            )}
          >
            {title}
          </button>
        </div>
        <div className={clsx('mt-1 flex min-w-0 flex-wrap items-center gap-1.5 text-xs', workspace.textSecondary)}>
          <span className="truncate">{entry.project}</span>
          <span aria-hidden="true">/</span>
          <span className="cw-cat">
            <span aria-hidden="true" className="cw-cat-dot" data-category={entry.category} />
            {categoryLabel}
          </span>
          <WorkspaceBadge theme={theme} tone={billable ? 'success' : 'neutral'}>
            {billable ? t('clockwork.ui.billable') : t('clockwork.ui.nonBillableLabel')}
          </WorkspaceBadge>
        </div>
        {entry.notes && taskTitle ? (
          <p className={clsx('mt-1 truncate text-xs', workspace.textMuted)}>{entry.notes}</p>
        ) : null}
      </div>
      <div className="clockwork-log-duration">{formatClock(entry.hours)}</div>
      <WorklogMenu theme={theme} canEdit={canEdit} hasTask={Boolean(entry.taskId)} {...actions} />
    </div>
  );
}
