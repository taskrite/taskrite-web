import React from 'react';
import clsx from 'clsx';
import { EnterpriseModal } from '@/components/layout/EnterpriseShell';
import { WorkspaceButton } from '@/components/ui/WorkspaceUI';
import { useI18n } from '@/context/LanguageContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { FormatDate, ThemeMode, TimeEntry } from '../types';
import { formatTime } from '../utils/dateTime';
import { FieldError, InfoTile } from './ClockworkShared';

export function DeleteWorklogDialog({
  theme,
  entry,
  loading,
  submissionError,
  formatDate,
  onCancel,
  onConfirm,
}: {
  theme: ThemeMode;
  entry: TimeEntry | null;
  loading: boolean;
  submissionError?: string;
  formatDate: FormatDate;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const workspace = getWorkspaceStyles(theme);
  const { t } = useI18n();
  return (
    <EnterpriseModal
      theme={theme}
      open={Boolean(entry)}
      onClose={onCancel}
      busy={loading}
      ariaLabel={t('clockwork.ui.deleteWorklog')}
      className="clockwork-modal max-w-md"
    >
      {entry ? (
        <div>
          <div className={clsx('border-b px-5 py-4', workspace.border)}>
            <h2 className={clsx('text-base font-semibold', theme === 'dark' ? 'text-rose-300' : 'text-rose-600')}>
              {t('clockwork.ui.deleteWorklog')}
            </h2>
            <p className={clsx('mt-1 text-xs', workspace.textSecondary)}>{t('clockwork.ui.deleteWorklogHint')}</p>
          </div>
          <div className="space-y-3 px-5 py-4">
            <InfoTile theme={theme} label={t('clockwork.ui.worklog')} value={entry.task} />
            <div className="grid grid-cols-2 gap-3">
              <InfoTile
                theme={theme}
                label={t('clockwork.ui.date')}
                value={formatDate(entry.date, { month: 'short', day: 'numeric', year: 'numeric' })}
              />
              <InfoTile theme={theme} label={t('clockwork.ui.duration')} value={formatTime(entry.hours)} />
            </div>
            <FieldError message={submissionError} />
          </div>
          <div className={clsx('enterprise-dialog-footer flex justify-end border-t px-5 py-4', workspace.border)}>
            <WorkspaceButton theme={theme} disabled={loading} onClick={onCancel}>
              {t('clockwork.ui.cancel')}
            </WorkspaceButton>
            <WorkspaceButton theme={theme} variant="danger" disabled={loading} onClick={onConfirm}>
              {loading ? t('clockworkWave.deleting') : t('clockwork.ui.deleteWorklog')}
            </WorkspaceButton>
          </div>
        </div>
      ) : null}
    </EnterpriseModal>
  );
}
