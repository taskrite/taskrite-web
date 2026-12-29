import React from 'react';
import { parseISO } from 'date-fns';
import { useAsyncScope, useLatestRequest } from '@/hooks/useAsyncScope';
import { fetchCalendarEventDetail } from '../api/calendarApi';
import type { CalendarEventDetail, CalendarTaskItem } from '../types';
import { calendarErrorStatus, isLostAccess } from '../utils/requestErrors';

/** The event being inspected. Compared by identity, so opening the same event again is a new selection. */
export type EventSelection = { id: number; loaded: boolean };

/**
 * What the side panel shows: one event, one task or the summary of a day. An item opened from a day keeps the day
 * underneath, so closing the item can return to it.
 */
export function useCalendarInspector(scope: ReturnType<typeof useAsyncScope>, productId: number | null) {
  const detailRequest = useLatestRequest(scope);
  const selection = React.useRef<EventSelection | null>(null);
  const [selectedDate, setSelectedDate] = React.useState<Date | null>(null);
  const [dayOpen, setDayOpen] = React.useState(false);
  const [event, setEvent] = React.useState<CalendarEventDetail | null>(null);
  const [task, setTask] = React.useState<CalendarTaskItem | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<{ status?: number } | null>(null);
  const [noteDraft, setNoteDraft] = React.useState('');
  const [noteError, setNoteError] = React.useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = React.useState(false);

  const closeItem = React.useCallback(() => {
    selection.current = null;
    detailRequest.cancel();
    setEvent(null);
    setTask(null);
    setNoteDraft('');
    setNoteError(null);
    setError(null);
    setLoading(false);
    setConfirmingDelete(false);
  }, [detailRequest]);

  const loadDetail = React.useCallback(
    async (target: EventSelection) => {
      if (!productId || selection.current !== target) return;
      const request = detailRequest.begin();
      const current = () => request.isCurrent() && selection.current === target;
      setLoading(true);
      setError(null);
      try {
        const detail = await fetchCalendarEventDetail(target.id, productId, request.signal);
        if (!current()) return;
        if (detail.id !== target.id || detail.productId !== productId) {
          setEvent(null);
          setNoteDraft('');
          setError({ status: 404 });
          return;
        }
        setEvent(detail);
        setSelectedDate(parseISO(detail.startDateTime));
        // A reload must not overwrite a note that is being written.
        if (!target.loaded) setNoteDraft(detail.notes[0]?.note ?? '');
        target.loaded = true;
      } catch (requestError) {
        if (!current()) return;
        setEvent(null);
        const status = calendarErrorStatus(requestError);
        if (isLostAccess(status)) {
          setNoteDraft('');
          target.loaded = false;
        }
        setError({ status });
      } finally {
        if (current()) setLoading(false);
      }
    },
    [productId, detailRequest],
  );

  const openEvent = React.useCallback(
    (id: number) => {
      closeItem();
      const target = { id, loaded: false };
      selection.current = target;
      void loadDetail(target);
    },
    [closeItem, loadDetail],
  );

  const openTask = React.useCallback(
    (next: CalendarTaskItem) => {
      closeItem();
      setTask(next);
      setSelectedDate(next.dueDate ? parseISO(next.dueDate) : null);
    },
    [closeItem],
  );

  const openDay = React.useCallback(
    (day: Date) => {
      closeItem();
      setSelectedDate(day);
      setDayOpen(true);
    },
    [closeItem],
  );

  const closeDay = React.useCallback(() => setDayOpen(false), []);

  const closeAll = React.useCallback(() => {
    closeItem();
    setDayOpen(false);
  }, [closeItem]);

  const reload = React.useCallback(() => {
    if (selection.current) void loadDetail(selection.current);
  }, [loadDetail]);

  /** The server refused an action on the open event: replace its content with the reason. */
  const dropEvent = React.useCallback(
    (target: EventSelection, status: number | undefined) => {
      detailRequest.cancel();
      target.loaded = false;
      setEvent(null);
      setLoading(false);
      setNoteDraft('');
      setError({ status });
    },
    [detailRequest],
  );

  const hasItem = Boolean(event || task || loading || error);
  return {
    selection,
    selectedDate,
    event,
    task,
    loading,
    error,
    noteDraft,
    setNoteDraft,
    noteError,
    setNoteError,
    confirmingDelete,
    setConfirmingDelete,
    dayOpen,
    hasItem,
    isOpen: dayOpen || hasItem,
    openEvent,
    openTask,
    openDay,
    closeItem,
    closeDay,
    closeAll,
    loadDetail,
    reload,
    dropEvent,
  };
}

export type CalendarInspector = ReturnType<typeof useCalendarInspector>;
