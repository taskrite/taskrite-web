import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { getApiErrorMessage } from '@/lib/api/apiErrors';
import { updateInvitationStatus } from '../api/calendarApi';
import type { CalendarInvitation, InvitationStatus } from '../types';
import type { CalendarCopy } from '../utils/copy';
import type { MutationGuard } from './useMutationGuard';

type Options = {
  copy: CalendarCopy;
  denied: boolean;
  guard: MutationGuard;
  loadInvitations: () => Promise<void>;
};

/** Answers invitations one at a time and reads the inbox again after each answer. */
export function useInvitationResponses({ copy, denied, guard, loadInvitations }: Options) {
  const { addNotification } = useNotification();
  const { locale } = useI18n();
  const [busyEventId, setBusyEventId] = React.useState<number | null>(null);
  const responseLock = React.useRef(false);

  const respond = async (invitation: CalendarInvitation, status: InvitationStatus) => {
    if (responseLock.current || denied) return;
    responseLock.current = true;
    const current = guard.capture();
    setBusyEventId(invitation.eventId);
    try {
      await updateInvitationStatus(invitation.eventId, status);
      if (!current()) return;
      addNotification(copy.invitationUpdated, 'success');
      await loadInvitations();
    } catch (requestError: unknown) {
      if (current())
        addNotification(getApiErrorMessage(requestError, { locale, operation: 'calendar.manage' }), 'error');
    } finally {
      responseLock.current = false;
      setBusyEventId(null);
    }
  };

  return { busyEventId, respond };
}
