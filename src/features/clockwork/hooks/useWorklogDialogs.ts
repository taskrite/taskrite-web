import React from 'react';
import type { ClockworkFormData, ClockworkFormErrors } from '../formTypes';
import type { TimeEntry } from '../types';
import type { ClockworkTimesheetSelection } from '../utils/model';
import { defaultFormData, duplicateFormData, formDataFrom } from '../utils/worklogForm';
import { useScopedState } from './useScopedState';

/** What is open on top of the page: the worklog form, a worklog, a timesheet day, or the delete question. */
export function useWorklogDialogs(scope: string, userId?: number) {
  const [detailEntry, setDetailEntry] = useScopedState<TimeEntry | null>(scope, null);
  const [selectedCell, setSelectedCell] = useScopedState<ClockworkTimesheetSelection | null>(scope, null);
  const [pendingDelete, setPendingDelete] = useScopedState<TimeEntry | null>(scope, null);
  const [formOpen, setFormOpen] = useScopedState(scope, false);
  const [editingEntry, setEditingEntry] = React.useState<TimeEntry | null>(null);
  const [formData, setFormData] = React.useState<ClockworkFormData>(defaultFormData);
  const [formErrors, setFormErrors] = React.useState<ClockworkFormErrors>({});
  /** Why the last save or delete failed; shown in the dialog it was started from. */
  const [submissionError, setSubmissionError] = React.useState<string>();

  const canEdit = (entry?: TimeEntry | null) => Boolean(entry?.developerId && userId && entry.developerId === userId);

  const openForm = (data: ClockworkFormData, editing: TimeEntry | null = null) => {
    setSubmissionError(undefined);
    setEditingEntry(editing);
    setFormErrors({});
    setFormData(data);
    setFormOpen(true);
  };
  const closeViews = () => {
    setDetailEntry(null);
    setSelectedCell(null);
  };
  const closeAll = React.useCallback(() => {
    setDetailEntry(null);
    setSelectedCell(null);
    setPendingDelete(null);
    setFormOpen(false);
    setEditingEntry(null);
  }, [setDetailEntry, setFormOpen, setPendingDelete, setSelectedCell]);

  return {
    detailEntry,
    setDetailEntry,
    selectedCell,
    setSelectedCell,
    closeViews,
    closeAll,
    canEdit,

    formOpen,
    formData,
    formErrors,
    setFormErrors,
    editingEntry,
    openForm,
    openNewForm: (seed?: Partial<ClockworkFormData>) => openForm({ ...defaultFormData(), ...seed }),
    openEditForm: (entry: TimeEntry) => {
      if (!canEdit(entry)) return;
      closeViews();
      openForm(formDataFrom(entry), entry);
    },
    duplicate: (entry: TimeEntry) => {
      closeViews();
      openForm(duplicateFormData(entry));
    },
    changeForm: (data: ClockworkFormData) => {
      setFormData(data);
      setFormErrors({});
      setSubmissionError(undefined);
    },
    closeForm: () => setFormOpen(false),
    /** After a save: the next form starts as a new worklog. */
    finishForm: () => {
      setFormOpen(false);
      setEditingEntry(null);
    },

    pendingDelete,
    askToDelete: (entry: TimeEntry) => {
      if (!canEdit(entry)) return;
      setSubmissionError(undefined);
      setPendingDelete(entry);
    },
    cancelDelete: () => setPendingDelete(null),

    submissionError,
    setSubmissionError,
  };
}

export type WorklogDialogs = ReturnType<typeof useWorklogDialogs>;
