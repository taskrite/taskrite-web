import { getApiErrorMessage } from '@/lib/api/apiErrors';
import React from 'react';
import { translate } from '@/i18n';
import type { SprintItem } from '@/features/task-management';
import { WorkspaceButton } from '@/components/ui/WorkspaceUI';
import { useDialogFocus } from '@/hooks/useDialogFocus';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { updateSprintSchedule } from '../api/sprintPlanningApi';
import { parseSprintDate } from '../utils/sprintCalendarModel';
import { useNotification } from '@/context/NotificationContext';
import { DateInput, parseDateOnly } from '@/components/ui/DatePicker';

export function SprintScheduleDialog({
  sprint,
  theme,
  locale = 'tr',
  onClose,
  onSaved,
}: {
  sprint: SprintItem;
  theme: 'light' | 'dark';
  locale?: 'tr' | 'en';
  onClose: () => void;
  onSaved: () => void;
}) {
  const workspace = getWorkspaceStyles(theme);
  const t = (key: string) => translate(locale, `sprintWorkspace.${key}`);
  const root = React.useRef<HTMLDivElement>(null);
  const running = React.useRef(false);
  const mounted = React.useRef(true);
  React.useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const [saving, setSaving] = React.useState(false);
  const [start, setStart] = React.useState(sprint.startDate ?? '');
  const [end, setEnd] = React.useState(sprint.endDate ?? '');
  const [error, setError] = React.useState<string | null>(null);
  const { addNotification } = useNotification();
  useDialogFocus(true, root, () => {
    if (!running.current) onClose();
  });
  const save = async () => {
    if (running.current) return;
    if (!parseSprintDate(start) || !parseSprintDate(end) || start > end) {
      setError(t('scheduleInvalid'));
      return;
    }
    if (sprint.sprintRevision == null) {
      setError(t('missingRevision'));
      return;
    }
    running.current = true;
    setSaving(true);
    setError(null);
    try {
      await updateSprintSchedule(sprint.id, start, end, sprint.sprintRevision);
      if (mounted.current) {
        addNotification(t('scheduleSaved'), 'success');
        onSaved();
      }
    } catch (err: unknown) {
      if (mounted.current) setError(getApiErrorMessage(err, { operation: 'sprint.manage' }));
    } finally {
      running.current = false;
      if (mounted.current) setSaving(false);
    }
  };
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      role="presentation"
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        if (!running.current) onClose();
      }}
    >
      <div
        ref={root}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={t('dates')}
        className={`max-h-[90dvh] w-full max-w-xl overflow-auto rounded-xl border p-5 ${workspace.modal}`}
      >
        <h2 className={`text-lg font-semibold ${workspace.textPrimary}`}>
          {sprint.name} · {t('dates')}
        </h2>
        <fieldset disabled={saving} className={`mt-4 grid gap-4 text-sm sm:grid-cols-2 ${workspace.textSecondary}`}>
          <label>
            {t('start')}
            <DateInput
              aria-label={t('start')}
              wrapperClassName="mt-1"
              className={`block w-full rounded border px-2 py-2 ${workspace.inputSoft}`}
              value={start}
              onChange={setStart}
            />
          </label>
          <label>
            {t('end')}
            <DateInput
              aria-label={t('end')}
              wrapperClassName="mt-1"
              className={`block w-full rounded border px-2 py-2 ${workspace.inputSoft}`}
              value={end}
              minDate={parseDateOnly(start) ?? undefined}
              onChange={setEnd}
            />
          </label>
        </fieldset>
        {error && (
          <p role="alert" className="mt-3 text-sm text-rose-500">
            {error}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <WorkspaceButton theme={theme} disabled={saving} onClick={onClose}>
            {t('cancel')}
          </WorkspaceButton>
          <WorkspaceButton theme={theme} variant="primary" disabled={saving} onClick={() => void save()}>
            {t(saving ? 'saving' : 'save')}
          </WorkspaceButton>
        </div>
      </div>
    </div>
  );
}
