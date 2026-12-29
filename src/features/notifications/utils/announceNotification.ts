import type { NotificationPayload } from '../types';
import { notificationCopy } from './notificationCopy';
import { getNotificationPreferences } from './notificationPreferences';

type PopupType = 'info' | 'warning' | 'error';
type ShowPopup = (message: string, type: PopupType, duration: number, title: string) => void;

const POPUP_DURATION_MS = 3500;

function popupType(category?: string): PopupType {
  if (category === 'error') return 'error';
  return category === 'warning' || category === 'calendar-reminder' ? 'warning' : 'info';
}

/** Announces a delivered notification inside the app and on the desktop, as the user's preferences allow. */
export function announceNotification(notification: NotificationPayload, locale: string, showPopup: ShowPopup) {
  const copy = notificationCopy(notification, locale);
  const preferences = getNotificationPreferences();
  if (preferences.inApp) showPopup(copy.content, popupType(notification.category), POPUP_DURATION_MS, copy.title);
  // Native prompts are user initiated elsewhere (Preferences); receiving an event never requests permission.
  if (!preferences.desktop || !('Notification' in window) || Notification.permission !== 'granted') return;
  const id = Number(notification.id);
  const native = new Notification(copy.title, {
    body: copy.content,
    icon: '/favicon.ico',
    tag: id > 0 ? `notification-${id}` : undefined,
  });
  native.onclick = () => {
    window.focus();
    window.dispatchEvent(new CustomEvent('taskrite:open-notification', { detail: notification }));
  };
}
