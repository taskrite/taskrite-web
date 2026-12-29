import { useCallback, useEffect, useState } from 'react';
import type { QueryClient } from '@tanstack/react-query';
import { useAsyncScope, useLatestRequest } from '@/hooks/useAsyncScope';
import { translate } from '@/i18n';
import { getTaskNote, saveTaskNote } from '../api/taskApi';
import { taskQueryKeys } from '../api/taskQueries';
import type { Task } from '../types';
import { isScopeExpired } from './lib/taskScope';
import type { TaskFeedback } from './useTaskFeedback';

type TaskNoteOptions = {
  selectedTask: Task | null;
  showTaskDetail: boolean;
  queryClient: QueryClient;
  feedback: TaskFeedback;
};

const EMPTY_NOTE = { text: '', saved: '' };

/** The user's note on the open task: loaded with the detail and saved on request. */
export function useTaskNote({
  selectedTask,
  showTaskDetail,
  queryClient,
  feedback: { addNotification, locale, reportError },
}: TaskNoteOptions) {
  // A load or save belongs to the task it was started for; its answer is dropped once another task is open.
  const openTaskId = showTaskDetail ? selectedTask?.id : undefined;
  const scope = useAsyncScope(JSON.stringify([openTaskId ?? null]));
  const loads = useLatestRequest(scope);
  const [note, setNote] = useState(EMPTY_NOTE);
  const [loadingTaskNote, setLoadingTaskNote] = useState(false);
  const [savingTaskNote, setSavingTaskNote] = useState(false);

  const setTaskNote = useCallback((text: string) => setNote(current => ({ ...current, text })), []);
  const clearTaskNote = useCallback(() => {
    setNote(EMPTY_NOTE);
    setLoadingTaskNote(false);
    setSavingTaskNote(false);
  }, []);

  const fetchTaskNote = useCallback(
    async (taskId: number) => {
      const load = loads.begin();
      setLoadingTaskNote(true);
      try {
        const saved = (await getTaskNote(taskId)).note ?? '';
        if (!load.isCurrent()) return;
        // Text typed while the note was loading stays.
        setNote(({ text, saved: replaced }) => ({ text: text === replaced ? saved : text, saved }));
      } catch (error: unknown) {
        if (isScopeExpired(error) || !load.isCurrent()) return;
        console.error('Task note load error:', error);
        reportError(error);
      } finally {
        if (load.isCurrent()) setLoadingTaskNote(false);
      }
    },
    [loads, reportError],
  );

  // Reloads per task, not on every field update of the same task.
  useEffect(() => clearTaskNote(), [clearTaskNote, openTaskId]);
  useEffect(() => {
    if (openTaskId !== undefined) void fetchTaskNote(openTaskId);
  }, [fetchTaskNote, openTaskId]);

  const handleSaveTaskNote = useCallback(async () => {
    if (!selectedTask) return;

    const isStillOpen = scope.capture();
    setSavingTaskNote(true);
    try {
      const sent = note.text;
      const saved = (await saveTaskNote(selectedTask.id, { note: sent })).note ?? sent;
      if (isStillOpen()) setNote(({ text }) => ({ text: text === sent ? saved : text, saved }));
      void queryClient.invalidateQueries({ queryKey: taskQueryKeys.notes(selectedTask.id) });
      void queryClient.invalidateQueries({ queryKey: taskQueryKeys.detail(selectedTask.id) });
      addNotification(translate(locale, 'ui.taskManagement.taskNoteSavedSuccessfully'), 'success');
    } catch (error: unknown) {
      if (isScopeExpired(error)) return;
      console.error('Task note save error:', error);
      reportError(error);
    } finally {
      if (isStillOpen()) setSavingTaskNote(false);
    }
  }, [addNotification, locale, note.text, queryClient, reportError, scope, selectedTask]);

  return {
    taskNote: note.text,
    setTaskNote,
    savedTaskNote: note.saved,
    loadingTaskNote,
    savingTaskNote,
    isTaskNoteDirty: note.text !== note.saved,
    clearTaskNote,
    handleSaveTaskNote,
  };
}
