import type { Dispatch, SetStateAction } from 'react';
import type { useAppDialog } from '@/context/AppDialogContext';
import type { useNotification } from '@/context/NotificationContext';

/** Services and state shapes that the workspace hooks hand to each other. */
export type AddNotification = ReturnType<typeof useNotification>['addNotification'];
export type AppDialog = ReturnType<typeof useAppDialog>;
export type StateSetter<T> = Dispatch<SetStateAction<T>>;
/** Success toast for a dialog that just closed; the texts are given in both languages. */
export type NotifyModalSuccess = (messageTr: string, messageEn: string) => void;
