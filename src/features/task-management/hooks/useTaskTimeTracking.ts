import { useCallback, useEffect, useMemo, useState } from 'react';
import API_URLS from '@/config/apiConfig';
import type { User } from '@/context/AuthContext';
import { useAsyncScope, useLatestRequest } from '@/hooks/useAsyncScope';
import { translate, translateFor } from '@/i18n';
import { authFetch } from '@/lib/api/apiClient';
import { ensureApiSuccess } from '@/lib/api/apiErrors';
import type { TimeEntryForm } from '../components/time-tracking/TimeEntryModal';
import type { Task, TimeEntry } from '../types';
import { calculateHours, formatPickerDate } from '../utils/taskDisplay';
import { buildTaskTimeTrackingSummary } from '../utils/viewModels';
import { isScopeExpired } from './lib/taskScope';
import type { AppDialog } from './lib/workspaceTypes';
import type { TaskFeedback } from './useTaskFeedback';

/** The detail lists the task's most recent work only. */
const HISTORY_DAYS = 30;

const emptyTimeEntryForm = (): TimeEntryForm => ({
  task: '',
  category: 'development',
  date: formatPickerDate(new Date()),
  notes: '',
  startTime: '09:00',
  endTime: '10:00',
});

type TaskTimeTrackingOptions = {
  currentProductId: number | null;
  user: User | null;
  selectedTask: Task | null;
  showTaskDetail: boolean;
  appDialog: AppDialog;
  feedback: TaskFeedback;
};

/** Time logged on the open task, and the form that adds an entry. */
export function useTaskTimeTracking({
  currentProductId,
  user,
  selectedTask,
  showTaskDetail,
  appDialog,
  feedback: { addNotification, locale, notifyModalSuccess, reportError },
}: TaskTimeTrackingOptions) {
  // Answers for a task that is no longer open are dropped.
  const openTaskId = showTaskDetail ? selectedTask?.id : undefined;
  const scope = useAsyncScope(JSON.stringify([currentProductId, openTaskId ?? null]));
  const loads = useLatestRequest(scope);
  const [timeEntries, setTimeEntries] = useState<TimeEntry[]>([]);
  const [loadingTimeEntries, setLoadingTimeEntries] = useState(false);
  const [showTimeEntryModal, setShowTimeEntryModal] = useState(false);
  const [timeEntryForm, setTimeEntryForm] = useState(emptyTimeEntryForm);
  const resetTimeEntryForm = useCallback(() => setTimeEntryForm(emptyTimeEntryForm()), []);
  const closeTimeEntryModal = useCallback(() => {
    setShowTimeEntryModal(false);
    resetTimeEntryForm();
  }, [resetTimeEntryForm]);
  const summary = useMemo(() => buildTaskTimeTrackingSummary(timeEntries), [timeEntries]);

  const fetchTimeEntries = useCallback(
    async (taskId: number) => {
      if (!currentProductId) return;

      const load = loads.begin();
      setLoadingTimeEntries(true);
      try {
        const endDate = new Date();
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - HISTORY_DAYS);
        const params = new URLSearchParams({
          productId: currentProductId.toString(),
          startDate: formatPickerDate(startDate),
          endDate: formatPickerDate(endDate),
          taskId: taskId.toString(),
        });

        const response = await authFetch(`${API_URLS.timeEntries}?${params.toString()}`);
        await ensureApiSuccess(response, 'task.update');
        const entries: TimeEntry[] = await response.json();
        if (load.isCurrent()) setTimeEntries(entries);
      } catch (error) {
        if (isScopeExpired(error) || !load.isCurrent()) return;
        console.error('Error fetching time entries:', error);
        reportError(error);
      } finally {
        if (load.isCurrent()) setLoadingTimeEntries(false);
      }
    },
    [currentProductId, loads, reportError],
  );

  // Reloads per task, not on every field update of the same task.
  useEffect(() => {
    setTimeEntries([]);
    setLoadingTimeEntries(false);
    if (openTaskId !== undefined) void fetchTimeEntries(openTaskId);
  }, [fetchTimeEntries, openTaskId]);

  /** Saves the entry; the dialog stays open with what was typed until the server has accepted it. */
  const handleAddTimeEntry = async () => {
    if (!timeEntryForm.task.trim() || !selectedTask || !currentProductId || !user) {
      addNotification(translate(locale, 'ui.taskManagement.fillAllFields'), 'warning');
      return;
    }

    const hours = calculateHours(timeEntryForm.startTime, timeEntryForm.endTime);
    if (hours <= 0) {
      addNotification(translate(locale, 'ui.taskManagement.enterValidTimes'), 'warning');
      return;
    }

    const isStillOpen = scope.capture();
    setLoadingTimeEntries(true);
    try {
      const response = await authFetch(API_URLS.timeEntries, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: currentProductId,
          project: selectedTask.title,
          task: timeEntryForm.task,
          category: timeEntryForm.category,
          hours,
          date: timeEntryForm.date,
          notes: timeEntryForm.notes,
          developer: `${user.name || user.username || 'Unknown'} (ID: ${user.userId})`,
          developerId: user.userId,
          startTime: timeEntryForm.startTime,
          endTime: timeEntryForm.endTime,
          taskId: selectedTask.id,
        }),
      });
      await ensureApiSuccess(response, 'task.update');

      if (isStillOpen()) {
        closeTimeEntryModal();
        await fetchTimeEntries(selectedTask.id);
      }
      notifyModalSuccess('Zaman kaydı oluşturuldu.', 'Time entry created.');
    } catch (error) {
      if (isScopeExpired(error)) return;
      console.error('Error creating time entry:', error);
      reportError(error);
    } finally {
      if (isStillOpen()) setLoadingTimeEntries(false);
    }
  };

  const handleDeleteTimeEntry = async (entryId: number) =>
    appDialog.guard(async () => {
      const confirmed = await appDialog.confirm({
        description: translateFor(locale.startsWith('tr'), 'ui.taskManagement.deleteTimeEntry'),
        variant: 'danger',
      });
      if (!confirmed || !selectedTask) return;

      const isStillOpen = scope.capture();
      setLoadingTimeEntries(true);
      try {
        const response = await authFetch(API_URLS.timeEntry(entryId), { method: 'DELETE' });
        await ensureApiSuccess(response, 'task.update');

        if (isStillOpen()) await fetchTimeEntries(selectedTask.id);
        notifyModalSuccess('Zaman kaydı silindi.', 'Time entry deleted.');
      } catch (error) {
        if (isScopeExpired(error)) return;
        console.error('Error deleting time entry:', error);
        reportError(error);
      } finally {
        if (isStillOpen()) setLoadingTimeEntries(false);
      }
    }, undefined);

  return {
    timeEntries,
    loadingTimeEntries,
    totalTrackedHours: summary.totalTrackedHours,
    latestTimeEntry: summary.latestTimeEntry,
    averageSessionHours: summary.averageSessionHours,
    topTimeCategory: summary.topTimeCategory,
    handleDeleteTimeEntry,
    showTimeEntryModal,
    setShowTimeEntryModal,
    closeTimeEntryModal,
    timeEntryForm,
    setTimeEntryForm,
    resetTimeEntryForm,
    handleAddTimeEntry,
  };
}
