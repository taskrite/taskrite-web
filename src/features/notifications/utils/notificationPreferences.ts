import React from 'react';

/**
 * Personal notification preferences, kept in this browser (like the other preferences on the Preferences page).
 * - inApp: show a pop-up for incoming notifications (they always stay in the notification centre).
 * - desktop: also show an operating-system notification; needs the browser permission.
 * - chatPreviews: show a preview pop-up for new chat messages outside the chat page.
 */
export type NotificationPreferences = { inApp: boolean; desktop: boolean; chatPreviews: boolean };

const STORAGE_KEY = 'taskrite.notificationPreferences';
const CHANGE_EVENT = 'taskrite:notification-preferences';
const DEFAULTS: NotificationPreferences = { inApp: true, desktop: true, chatPreviews: true };

let cached: { raw: string | null; value: NotificationPreferences } | null = null;

export function getNotificationPreferences(): NotificationPreferences {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    /* storage blocked: defaults */
  }
  if (cached && cached.raw === raw) return cached.value;
  let value = DEFAULTS;
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Partial<NotificationPreferences>;
      value = {
        inApp: typeof parsed.inApp === 'boolean' ? parsed.inApp : DEFAULTS.inApp,
        desktop: typeof parsed.desktop === 'boolean' ? parsed.desktop : DEFAULTS.desktop,
        chatPreviews: typeof parsed.chatPreviews === 'boolean' ? parsed.chatPreviews : DEFAULTS.chatPreviews,
      };
    } catch {
      value = DEFAULTS;
    }
  }
  cached = { raw, value };
  return value;
}

export function setNotificationPreference<K extends keyof NotificationPreferences>(
  key: K,
  value: NotificationPreferences[K],
) {
  const next = { ...getNotificationPreferences(), [key]: value };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* keep working without persistence */
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) onChange();
  };
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener('storage', onStorage);
  };
}

export function useNotificationPreferences(): NotificationPreferences {
  return React.useSyncExternalStore(subscribe, getNotificationPreferences, () => DEFAULTS);
}
