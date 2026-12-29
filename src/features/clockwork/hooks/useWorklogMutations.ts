import React from 'react';
import { createTimeEntry, deleteTimeEntry, updateTimeEntry } from '../api/clockworkApi';
import type { Translate } from '../types';
import { validateWorklogForm, worklogPayload } from '../utils/worklogForm';
import type { ScopeGuard } from './useClockworkScope';
import { useScopedState } from './useScopedState';
import type { WorklogDialogs } from './useWorklogDialogs';

type MutationKind = 'save' | 'delete';

/** Saves and deletes worklogs from the dialogs, one at a time. */
export function useWorklogMutations({
  scope,
  guard,
  dialogs,
  product,
  blocked,
  refresh,
  notifySuccess,
  t,
}: {
  scope: string;
  guard: ScopeGuard;
  dialogs: WorklogDialogs;
  product: { id: number | null; name: string };
  /** The worklogs could not be loaded, so nothing may be changed. */
  blocked: boolean;
  refresh: () => Promise<void>;
  notifySuccess: (message: string) => void;
  t: Translate;
}) {
  const [running, setRunning] = useScopedState<MutationKind | null>(scope, null);
  // A ref, not the state above: it also holds for a second click before the next render and across scopes.
  const locked = React.useRef(false);

  /** `work` gets a check that turns false once the person left this scope or lost access while waiting. */
  const run = async (kind: MutationKind, errorKey: string, work: (stillAllowed: () => boolean) => Promise<void>) => {
    const stillAllowed = guard.capture();
    locked.current = true;
    setRunning(kind);
    try {
      await work(stillAllowed);
    } catch {
      if (stillAllowed()) dialogs.setSubmissionError(t(errorKey));
    } finally {
      locked.current = false;
      setRunning(null);
    }
  };

  const submitForm = async () => {
    const { editingEntry, formData, formOpen } = dialogs;
    if (locked.current || blocked || !formOpen || (editingEntry && !dialogs.canEdit(editingEntry))) return;
    dialogs.setSubmissionError(undefined);
    const errors = validateWorklogForm(formData, Boolean(product.id && product.name), t);
    dialogs.setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const payload = worklogPayload(formData, product, editingEntry);
    await run('save', 'clockworkWave.saveError', async stillAllowed => {
      if (editingEntry) await updateTimeEntry(editingEntry.id, payload);
      else await createTimeEntry(payload);
      if (!stillAllowed()) return;
      notifySuccess(t(editingEntry ? 'clockwork.updated' : 'clockwork.added'));
      dialogs.finishForm();
      await refresh();
    });
  };

  const confirmDelete = async () => {
    const entry = dialogs.pendingDelete;
    if (!entry || blocked || !dialogs.canEdit(entry) || locked.current) return;
    dialogs.setSubmissionError(undefined);
    await run('delete', 'clockworkWave.deleteError', async stillAllowed => {
      await deleteTimeEntry(entry.id);
      if (!stillAllowed()) return;
      dialogs.closeViews();
      dialogs.cancelDelete();
      await refresh();
      if (stillAllowed()) notifySuccess(t('clockwork.deleted'));
    });
  };

  return { submitForm, confirmDelete, saving: running === 'save', deleting: running === 'delete' };
}
