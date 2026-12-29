import { useCallback, useMemo } from 'react';
import { useNotification } from '@/context/NotificationContext';
import type { Locale } from '@/i18n/index';
import { getSortLocale } from '@/lib/format/localeFormatting';
import { getTaskApiErrorMessage } from '../api/apiResult';
import type { AddNotification, NotifyModalSuccess } from './lib/workspaceTypes';

export type TaskFeedback = {
  locale: Locale;
  addNotification: AddNotification;
  /** Shows the safe, localized message of a failed task request. */
  reportError: (error: unknown) => void;
  notifyModalSuccess: NotifyModalSuccess;
};

/** Toasts of the task workspace in the interface language. */
export function useTaskFeedback(locale: Locale): TaskFeedback {
  const { addNotification } = useNotification();
  const reportError = useCallback(
    (error: unknown) => addNotification(getTaskApiErrorMessage(error, '', locale), 'error'),
    [addNotification, locale],
  );
  const notifyModalSuccess = useCallback<NotifyModalSuccess>(
    (messageTr, messageEn) => {
      addNotification(getSortLocale(locale).startsWith('tr') ? messageTr : messageEn, 'success');
    },
    [addNotification, locale],
  );
  return useMemo(
    () => ({ locale, addNotification, reportError, notifyModalSuccess }),
    [locale, addNotification, reportError, notifyModalSuccess],
  );
}
