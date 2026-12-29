import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { getApiErrorMessage } from '@/lib/api/apiErrors';

export function useBacklogNotifications() {
  const { addNotification } = useNotification();
  const { locale } = useI18n();
  const notifyError = React.useCallback(
    (error: unknown) => addNotification(getApiErrorMessage(error, { locale, operation: 'sprint.manage' }), 'error'),
    [addNotification, locale],
  );
  return { notify: addNotification, notifyError };
}
