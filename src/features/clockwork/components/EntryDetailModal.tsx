import React from 'react';
import clsx from 'clsx';
import { EnterpriseModal } from '@/components/layout/EnterpriseShell';
import { PriorityBars } from '@/components/ui/PriorityBars';
import { WorkspaceButton } from '@/components/ui/WorkspaceUI';
import { useI18n } from '@/context/LanguageContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { taskKey } from '@/features/task-management/utils/taskKey';
import type { FormatDate, Task, ThemeMode, TimeEntry, WorkCategory } from '../types';
import { formatTime } from '../utils/dateTime';
import { isClockworkBillable } from '../utils/model';
import { categoryChipClass } from '../utils/presentation';

type EntryDetailProps = {
  theme: ThemeMode;
  entry: TimeEntry;
  task?: Task;
  canEdit: boolean;
  getCategoryLabel: (category: WorkCategory) => string;
  formatDate: FormatDate;
  onClose: () => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  openTask: (taskId?: number) => void;
};

/** One worklog in full. */
export function EntryDetailModal({ entry, ...props }: Omit<EntryDetailProps, 'entry'> & { entry: TimeEntry | null }) {
  const { t } = useI18n();
  return (
    <EnterpriseModal
      theme={props.theme}
      open={Boolean(entry)}
      onClose={props.onClose}
      ariaLabel={t('clockwork.ui.viewDetails')}
      className="clockwork-modal max-w-xl"
    >
      {entry ? <EntryDetail entry={entry} {...props} /> : null}
    </EnterpriseModal>
  );
}

function EntryDetail({
  theme,
  entry,
  task,
  canEdit,
  getCategoryLabel,
  formatDate,
  onClose,
  onEdit,
  onDuplicate,
  onDelete,
  openTask,
}: EntryDetailProps) {
  const workspace = getWorkspaceStyles(theme);
  const { t } = useI18n();
  const title = task?.title || entry.task || entry.notes || t('clockworkWave.noTask');
  const billable = isClockworkBillable(entry);
  const hasRange = Boolean(entry.startTime && entry.endTime);

  return (
    <div className="cw-detail">
      <header className={clsx('cw-detail-header border-b', workspace.border)}>
        <div className="min-w-0">
          <p className={clsx('cw-detail-context', workspace.textSecondary)}>
            {entry.project}
            <span aria-hidden="true"> · </span>
            {formatDate(entry.date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
          </p>
          <h2 className={clsx('cw-detail-title', workspace.textPrimary)}>{title}</h2>
        </div>
        <button type="button" className="cw-detail-close" onClick={onClose} aria-label={t('clockwork.ui.close')}>
          <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16">
            <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </button>
      </header>

      <div className="cw-detail-body">
        {/* Duration is the point of a worklog, so it leads; the time range sits under it. */}
        <div className="cw-detail-hero">
          <div>
            <p className={clsx('cw-detail-label', workspace.textSecondary)}>{t('clockwork.ui.duration')}</p>
            <p className={clsx('cw-detail-duration', workspace.textPrimary)}>{formatTime(entry.hours)}</p>
            <p className={clsx('cw-detail-range', workspace.textSecondary)}>
              {hasRange ? `${entry.startTime}–${entry.endTime}` : t('clockworkWave.noTimeRange')}
            </p>
          </div>
          <div className="cw-detail-chips">
            <span
              className={clsx(
                'inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium',
                categoryChipClass(entry.category),
              )}
            >
              {getCategoryLabel(entry.category)}
            </span>
            <span className="tr-status-pill" data-tone={billable ? 'success' : 'neutral'}>
              {billable ? t('clockwork.ui.billable') : t('clockwork.ui.nonBillableLabel')}
            </span>
          </div>
        </div>

        <dl className="cw-detail-facts">
          <div>
            <dt className={workspace.textSecondary}>{t('clockworkWave.loggedBy')}</dt>
            <dd className={workspace.textPrimary}>{entry.developer || '—'}</dd>
          </div>
        </dl>

        {entry.taskId ? (
          <section className={clsx('cw-detail-section', workspace.border)} aria-label={t('clockworkWave.linkedTask')}>
            <p className={clsx('cw-detail-label', workspace.textSecondary)}>{t('clockworkWave.linkedTask')}</p>
            <button type="button" className="cw-detail-task" onClick={() => openTask(entry.taskId)}>
              <span className="cw-detail-task-key">{taskKey(entry.taskId)}</span>
              <span className={clsx('cw-detail-task-title', workspace.textPrimary)}>
                {task?.title || entry.task || '—'}
              </span>
              {task?.priority ? (
                <span className="tr-priority text-xs" data-priority={task.priority}>
                  <PriorityBars priority={task.priority} size={12} />
                </span>
              ) : null}
              <span aria-hidden="true" className={workspace.textSecondary}>
                ↗
              </span>
            </button>
          </section>
        ) : null}

        {entry.notes ? (
          <section className="cw-detail-section">
            <p className={clsx('cw-detail-label', workspace.textSecondary)}>{t('clockworkWave.notes')}</p>
            <p className={clsx('cw-detail-notes', workspace.textPrimary)}>{entry.notes}</p>
          </section>
        ) : null}
      </div>

      <div className={clsx('enterprise-dialog-footer cw-detail-footer border-t', workspace.border)}>
        {canEdit ? (
          <WorkspaceButton theme={theme} className="sm:mr-auto" variant="danger" onClick={onDelete}>
            {t('clockwork.ui.delete')}
          </WorkspaceButton>
        ) : null}
        <WorkspaceButton theme={theme} onClick={onDuplicate}>
          {t('clockwork.ui.duplicate')}
        </WorkspaceButton>
        {canEdit ? (
          <WorkspaceButton theme={theme} variant="primary" onClick={onEdit}>
            {t('clockwork.ui.edit')}
          </WorkspaceButton>
        ) : (
          <WorkspaceButton theme={theme} variant="primary" onClick={onClose}>
            {t('clockwork.ui.close')}
          </WorkspaceButton>
        )}
      </div>
    </div>
  );
}
