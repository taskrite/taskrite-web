import React from 'react';
import clsx from 'clsx';
import { DateInput } from '@/components/ui/DatePicker';
import { WorkspaceButton } from '@/components/ui/WorkspaceUI';
import { EnterpriseModal } from '@/components/layout/EnterpriseShell';
import { useI18n } from '@/context/LanguageContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { taskKey } from '@/features/task-management/utils/taskKey';
import { getDatePickerFormat, getDatePickerLocale } from '@/lib/format/localeFormatting';
import type { ClockworkFormData, ClockworkFormErrors } from '../formTypes';
import type { ThemeMode, WorkCategory } from '../types';
import { calculateHours, formatTime } from '../utils/dateTime';
import { isBillableCategory } from '../utils/model';
import type { ClockworkCategoryOption } from '../utils/presentation';
import type { RecentTaskChoice } from '../utils/summary';
import { DAILY_TARGET_HOURS, formatClock } from '../utils/workload';
import { FieldError } from './ClockworkShared';
import { ClockworkTaskPicker } from './ClockworkTaskPicker';
import { WorklogTimeFields } from './WorklogTimeFields';

/** Form for a new worklog or a change to an existing one. */
export function TimeEntryModal({
  theme,
  open,
  editing,
  formData,
  errors,
  categories,
  recentTasks,
  recentChoices = [],
  productId = null,
  loading,
  submissionError,
  dayHours,
  onClose,
  onChange,
  onSubmit,
}: {
  theme: ThemeMode;
  /** Hours already logged on the form's date, leaving out the entry being edited. */
  dayHours?: number;
  open: boolean;
  editing: boolean;
  formData: ClockworkFormData;
  errors: ClockworkFormErrors;
  categories: ClockworkCategoryOption[];
  recentTasks: string[];
  /** Latest distinct tasks of the person logging time, offered as one-click picks. */
  recentChoices?: RecentTaskChoice[];
  productId?: number | null;
  loading: boolean;
  submissionError?: string;
  onClose: () => void;
  onChange: (value: ClockworkFormData) => void;
  onSubmit: () => void;
}) {
  const workspace = getWorkspaceStyles(theme);
  const { t, locale } = useI18n();
  const input = clsx('w-full rounded-md border px-3 py-2 text-sm outline-none', workspace.input);
  const labelClass = clsx('mb-1 block text-xs font-medium', workspace.textSecondary);
  const title = t(editing ? 'clockwork.ui.editWorklog' : 'clockwork.ui.logTime');
  const saveLabel = t(editing ? 'clockwork.ui.saveChanges' : 'clockwork.ui.createWorklog');
  const formRef = React.useRef<HTMLFormElement>(null);

  // A rejected form moves the focus to its first problem.
  React.useEffect(() => {
    if (!open) return;
    const invalid = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    const invalidEnd = errors.duration
      ? formRef.current?.querySelector<HTMLElement>('[data-clockwork-end] select')
      : null;
    (invalid ?? invalidEnd)?.focus();
  }, [errors, open]);

  return (
    <EnterpriseModal
      theme={theme}
      open={open}
      onClose={onClose}
      busy={loading}
      ariaLabel={title}
      className="clockwork-modal max-w-2xl"
    >
      <form
        ref={formRef}
        noValidate
        onSubmit={event => {
          event.preventDefault();
          onSubmit();
        }}
        onKeyDown={event => {
          if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !loading) {
            event.preventDefault();
            onSubmit();
          }
        }}
      >
        <div className={clsx('border-b px-5 py-4', workspace.border)}>
          <h2 className={clsx('text-base font-semibold', workspace.textPrimary)}>{title}</h2>
          <p className={clsx('mt-1 text-xs', workspace.textSecondary)}>{t('clockwork.ui.manualEntryDescription')}</p>
        </div>
        <div className="px-5 py-4">
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_190px]">
            <div className="space-y-3">
              <label className="block">
                <span className={labelClass}>{t('clockwork.ui.taskProject')} *</span>
                <ClockworkTaskPicker
                  productId={productId}
                  value={formData.task}
                  taskId={formData.taskId}
                  recentTasks={recentTasks}
                  locale={locale}
                  disabled={loading}
                  invalid={Boolean(errors.task)}
                  describedBy={errors.task ? 'clockwork-task-error' : undefined}
                  inputClassName={clsx(input, 'pr-16', errors.task && 'border-rose-400')}
                  onChange={choice => onChange({ ...formData, task: choice.title, taskId: choice.taskId })}
                />
                <FieldError id="clockwork-task-error" message={errors.task} />
              </label>
              {recentChoices.length > 0 ? (
                <p className={clsx('cw-recent -mt-2 text-xs', workspace.textSecondary)}>
                  {t('clockworkRedesign.recentlyUsed')}{' '}
                  {recentChoices.map((choice, index) => (
                    <React.Fragment key={`${choice.taskId ?? ''}-${choice.title}`}>
                      {index > 0 ? <span aria-hidden="true"> · </span> : null}
                      <button
                        type="button"
                        className="cw-link-btn"
                        disabled={loading}
                        onClick={() => onChange({ ...formData, task: choice.title, taskId: choice.taskId })}
                      >
                        {choice.taskId ? `${taskKey(choice.taskId)} ` : ''}
                        {choice.title}
                      </button>
                    </React.Fragment>
                  ))}
                </p>
              ) : null}
              <div className="grid gap-3 sm:grid-cols-2">
                <label>
                  <span className={labelClass}>{t('clockwork.ui.date')} *</span>
                  <DateInput
                    aria-label={t('clockwork.ui.date')}
                    locale={getDatePickerLocale(locale)}
                    dateFormat={getDatePickerFormat(locale)}
                    value={formData.date}
                    onChange={date => onChange({ ...formData, date })}
                    disabled={loading}
                    className={clsx(input, errors.date && 'border-rose-400')}
                    aria-invalid={Boolean(errors.date)}
                    aria-describedby={errors.date ? 'clockwork-date-error' : undefined}
                  />
                  <FieldError id="clockwork-date-error" message={errors.date} />
                </label>
                <label>
                  <span className={labelClass}>{t('clockwork.ui.category')}</span>
                  <select
                    disabled={loading}
                    value={formData.category}
                    onChange={event => onChange({ ...formData, category: event.target.value as WorkCategory })}
                    className={input}
                  >
                    {categories.map(category => (
                      <option key={category.value} value={category.value}>
                        {category.label}
                      </option>
                    ))}
                  </select>
                  {/* Billing follows the category; the person logging time does not choose it. */}
                  <span className={clsx('mt-1 block text-xs', workspace.textSecondary)}>
                    {t(
                      isBillableCategory(formData.category)
                        ? 'clockworkRedesign.billableAuto'
                        : 'clockworkRedesign.nonBillableAuto',
                    )}
                  </span>
                </label>
              </div>
              <WorklogTimeFields
                theme={theme}
                formData={formData}
                error={errors.duration}
                disabled={loading}
                inputClassName={input}
                onChange={onChange}
              />
              <label className="block">
                <span className={labelClass}>{t('clockwork.ui.description')}</span>
                <textarea
                  disabled={loading}
                  value={formData.notes}
                  onChange={event => onChange({ ...formData, notes: event.target.value })}
                  rows={3}
                  className={input}
                />
              </label>
            </div>
            <WorklogSummary theme={theme} formData={formData} editing={editing} dayHours={dayHours} />
          </div>
          <FieldError message={errors.product || submissionError} />
        </div>
        <div
          className={clsx(
            'enterprise-dialog-footer flex items-center justify-end border-t px-5 py-4',
            workspace.border,
          )}
        >
          <span className={clsx('mr-auto hidden text-xs sm:inline', workspace.textSecondary)}>
            {t('clockworkRedesign.saveShortcut')}
          </span>
          <WorkspaceButton theme={theme} type="button" disabled={loading} onClick={onClose}>
            {t('clockwork.ui.cancel')}
          </WorkspaceButton>
          <WorkspaceButton theme={theme} type="submit" variant="primary" disabled={loading}>
            {loading ? t('clockworkWave.saving') : saveLabel}
          </WorkspaceButton>
        </div>
      </form>
    </EnterpriseModal>
  );
}

/** What will be saved, and what it does to the total of that day. */
function WorklogSummary({
  theme,
  formData,
  editing,
  dayHours,
}: {
  theme: ThemeMode;
  formData: ClockworkFormData;
  editing: boolean;
  dayHours?: number;
}) {
  const workspace = getWorkspaceStyles(theme);
  const { t } = useI18n();
  const duration = calculateHours(formData.startTime, formData.endTime);
  return (
    <aside className="clockwork-duration-summary">
      <p className={clsx('text-[11px] font-semibold uppercase', workspace.textMuted)}>{t('clockwork.ui.summary')}</p>
      <p className={clsx('mt-2 text-2xl font-semibold tabular-nums', workspace.textPrimary)}>
        {duration > 0 ? formatTime(duration) : '—'}
      </p>
      <p className={clsx('mt-1 text-xs', workspace.textSecondary)}>
        {formData.startTime} - {formData.endTime}
      </p>
      <div className={clsx('mt-3 border-t pt-3', workspace.border)}>
        <p className={clsx('break-words text-xs font-medium', workspace.textPrimary)}>
          {formData.task.trim() || t('clockwork.ui.noTaskSelected')}
        </p>
        <p className={clsx('mt-1 text-xs', workspace.textSecondary)}>
          {editing ? t('clockwork.ui.editEntryHint') : t('clockwork.ui.createEntryHint')}
        </p>
      </div>
      {dayHours !== undefined ? (
        <div className={clsx('mt-3 border-t pt-3 text-xs', workspace.border, workspace.textSecondary)}>
          <p>
            {t('clockworkRedesign.dayTotalPreview', {
              before: formatClock(dayHours),
              after: formatClock(dayHours + Math.max(0, duration)),
            })}
          </p>
          <p className="mt-1">{t('clockworkRedesign.dailyTarget', { target: formatClock(DAILY_TARGET_HOURS) })}</p>
        </div>
      ) : null}
    </aside>
  );
}
