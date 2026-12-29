import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { getApiErrorMessage } from '@/lib/api/apiErrors';
import { saveEventNote } from '../api/calendarApi';
import type { CalendarCopy } from '../utils/copy';
import { calendarErrorStatus, isLostAccess } from '../utils/requestErrors';
import type { CalendarInspector } from './useCalendarInspector';
import type { MutationGuard } from './useMutationGuard';

type Options = { copy: CalendarCopy; denied: boolean; guard: MutationGuard; inspector: CalendarInspector };

/** Saves the note of the inspected event. The draft itself belongs to the inspector, which clears it on close. */
export function useEventNote({ copy, denied, guard, inspector }: Options) {
  const { addNotification } = useNotification();
  const { locale } = useI18n();
  const [saving, setSaving] = React.useState(false);
  const saveLock = React.useRef(false);

  const save = async () => {
    const { event } = inspector;
    const target = inspector.selection.current;
    const note = inspector.noteDraft.trim();
    if (!event || !target || !note || saveLock.current || denied) return;

    const ownsScope = guard.capture();
    const current = () => ownsScope() && inspector.selection.current === target;
    saveLock.current = true;
    inspector.setNoteError(null);
    setSaving(true);
    try {
      await saveEventNote(event.id, event.notes[0]?.id ?? null, { note });
      if (!current()) return;
      addNotification(copy.noteSaved, 'success');
      await inspector.loadDetail(target);
    } catch (requestError: unknown) {
      if (!current()) return;
      const status = calendarErrorStatus(requestError);
      if (isLostAccess(status)) inspector.dropEvent(target, status);
      else inspector.setNoteError(getApiErrorMessage(requestError, { locale, operation: 'calendar.manage' }));
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  };

  return { saving, save };
}
