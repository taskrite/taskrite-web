import React from 'react';
import type { CalendarEventDetail, CalendarEventPayload } from '../types';
import { eventFormFrom, newEventForm } from '../utils/eventForm';
import { nextPlanningSlot } from '../utils/scheduling';

/** State of the create/edit dialog. Saving is done by `useEventMutations`. */
export function useEventEditor(productId: number | null) {
  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState<CalendarEventPayload>(() => newEventForm(productId));
  /** The event being changed, or null when a new one is planned. */
  const [eventId, setEventId] = React.useState<number | null>(null);
  const [submitError, setSubmitError] = React.useState<string | null>(null);

  const show = React.useCallback((nextForm: CalendarEventPayload, nextEventId: number | null) => {
    setEventId(nextEventId);
    setForm(nextForm);
    setSubmitError(null);
    setOpen(true);
  }, []);

  const openNewAt = React.useCallback((start: Date) => show(newEventForm(productId, start), null), [productId, show]);
  const openNew = React.useCallback(() => openNewAt(nextPlanningSlot()), [openNewAt]);
  const openExisting = React.useCallback((event: CalendarEventDetail) => show(eventFormFrom(event), event.id), [show]);

  const close = React.useCallback(() => setOpen(false), []);
  /** Closes the dialog and forgets which event it was about. */
  const reset = React.useCallback(() => {
    setOpen(false);
    setSubmitError(null);
    setEventId(null);
  }, []);

  return { open, form, setForm, eventId, submitError, setSubmitError, openNew, openNewAt, openExisting, close, reset };
}

export type EventEditor = ReturnType<typeof useEventEditor>;
