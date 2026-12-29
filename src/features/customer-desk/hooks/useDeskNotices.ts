import React from 'react';
import { useNotification } from '@/context/NotificationContext';
import type { useWorkspaceAsyncScope } from '@/hooks/useAsyncScope';
import { getApiErrorMessage } from '@/lib/api/apiErrors';
import { AttachmentRequestError } from '../api/ticketResponse';
import type { CustomerTicketAttachmentPolicy } from '../types';
import { attachmentErrorText } from '../utils/attachmentRules';
import { deskText } from '../utils/deskModel';

export type DeskScope = ReturnType<typeof useWorkspaceAsyncScope>;

/** What every part of the desk needs: whose data it works on, and how to tell the user about results. */
export interface DeskContext {
  productId: number | null;
  scope: DeskScope;
  locale: string;
  notices: ReturnType<typeof useDeskNotices>;
}

/** Notifications of the desk, and the text of its live region for screen readers. */
export function useDeskNotices(scope: DeskScope, locale: string) {
  const { addNotification } = useNotification();
  const [liveMessage, setLiveMessage] = React.useState('');

  React.useLayoutEffect(() => {
    setLiveMessage('');
  }, [scope.key, scope.enabled]);

  const notifyError = React.useCallback(
    (error: unknown) => {
      addNotification(getApiErrorMessage(error, { locale, operation: 'report.manage' }), 'error');
    },
    [addNotification, locale],
  );
  const notifyFailure = (message: string) => addNotification(message, 'error');
  const notifySendError = (error: unknown, policy: CustomerTicketAttachmentPolicy | null) => {
    if (error instanceof AttachmentRequestError) notifyFailure(attachmentErrorText(locale, error, policy));
    else notifyError(error);
  };
  const announce = (message: string, type: 'success' | 'warning' = 'success') => {
    setLiveMessage(message);
    addNotification(message, type);
  };
  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      addNotification(deskText(locale, 'copied'), 'success');
    } catch {
      notifyFailure(deskText(locale, 'actionFailed'));
    }
  };

  return { liveMessage, setLiveMessage, announce, notifyError, notifyFailure, notifySendError, copy };
}
