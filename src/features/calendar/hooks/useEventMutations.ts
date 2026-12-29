import React from 'react';
import { parseISO } from 'date-fns';
import { useNotification } from '@/context/NotificationContext';
import { errorMessage } from '@/lib/api/errorShape';
import { createCalendarEvent, deleteCalendarEvent, updateCalendarEvent } from '../api/calendarApi';
import type { CalendarCopy } from '../utils/copy';
import { calendarErrorStatus, isLostAccess } from '../utils/requestErrors';
import { validateCalendarPlan } from '../utils/scheduling';
import type { CalendarInspector } from './useCalendarInspector';
import type { EventEditor } from './useEventEditor';
import type { MutationGuard } from './useMutationGuard';

type Options = {
  productId: number | null;
  copy: CalendarCopy;
  denied: boolean;
  guard: MutationGuard;
  editor: EventEditor;
  inspector: CalendarInspector;
  loadPlanner: () => Promise<void>;
  loadInvitations: () => Promise<void>;
};

/** Saves and deletes events, then reads the schedule again. */
export function useEventMutations(options: Options) {
  const { productId, copy, denied, guard, editor, inspector, loadPlanner, loadInvitations } = options;
  const { addNotification } = useNotification();
  const [saving, setSaving] = React.useState(false);
  const saveLock = React.useRef(false);

  const submitEvent = async () => {
    if (saveLock.current || denied || !productId) return;
    const { form, eventId } = editor;
    if (Object.keys(validateCalendarPlan(form)).length > 0) {
      addNotification(copy.eventRequiredFields, 'warning');
      return;
    }

    editor.setSubmitError(null);
    const current = guard.capture();
    const inspected = inspector.selection.current;
    saveLock.current = true;
    setSaving(true);
    try {
      if (eventId) {
        const { productId: _productId, ...changes } = form;
        void _productId;
        await updateCalendarEvent(eventId, changes);
        if (!current()) return;
        addNotification(copy.eventUpdated, 'success');
        if (inspected?.id === eventId && inspector.selection.current === inspected)
          void inspector.loadDetail(inspected);
      } else {
        await createCalendarEvent({ ...form, productId });
        if (!current()) return;
        addNotification(copy.eventSaved, 'success');
      }

      editor.close();
      await loadPlanner();
      void loadInvitations();
    } catch (requestError: unknown) {
      if (!current()) return;
      editor.setSubmitError(errorMessage(requestError) || copy.eventSaveError);
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  };

  /** Deletes the inspected event. A failure is thrown so the confirmation dialog can show it. */
  const deleteEvent = async () => {
    const { event } = inspector;
    if (!event || denied) return;
    const current = guard.capture();
    const inspected = inspector.selection.current;
    const deletedDate = event.startDateTime ? parseISO(event.startDateTime) : inspector.selectedDate;
    setSaving(true);
    try {
      await deleteCalendarEvent(event.id);
      if (!current()) return;
      if (inspector.selection.current === inspected) {
        addNotification(copy.eventDeleted, 'success');
        if (deletedDate) inspector.openDay(deletedDate);
        else inspector.closeItem();
      }
      await loadPlanner();
      void loadInvitations();
    } catch (requestError: unknown) {
      if (!current() || inspector.selection.current !== inspected) return;
      if (isLostAccess(calendarErrorStatus(requestError))) {
        inspector.closeItem();
        void loadPlanner();
      }
      throw requestError;
    } finally {
      setSaving(false);
    }
  };

  return { saving, submitEvent, deleteEvent };
}
