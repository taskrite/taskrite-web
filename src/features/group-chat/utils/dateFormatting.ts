import { parseBusinessTimestamp, localDayKey } from '@/lib/format/businessTime';
import { getDateLocale } from '@/lib/format/localeFormatting';
import { translate } from '@/i18n';
export type ChatLocale = 'tr' | 'en' | string;

export function isSameCalendarDay(left: string | Date, right: string | Date): boolean {
  const leftDay = localDayKey(left);
  return Boolean(leftDay) && leftDay === localDayKey(right);
}

export function formatMessageDayLabel(timestamp: string, locale: ChatLocale, now = new Date()): string {
  const date = parseBusinessTimestamp(timestamp);
  const yesterday = new Date(now.getTime() - 86400000);

  if (isSameCalendarDay(date, now)) {
    return translate(locale, 'ui.dateFormatting.today');
  }

  if (isSameCalendarDay(date, yesterday)) {
    return translate(locale, 'ui.dateFormatting.yesterday');
  }

  return date.toLocaleDateString(getDateLocale(locale), {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

export function formatRelativeLastSeen(lastSeen: Date, locale: ChatLocale, now = new Date()): string {
  const diff = now.getTime() - lastSeen.getTime();
  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (mins < 1) {
    return translate(locale, 'ui.dateFormatting.activeJustNow');
  }

  if (mins < 60) {
    return translate(locale, 'auto.groupChat_activeMinutesAgo', { count: mins });
  }

  if (hours < 24) {
    return translate(locale, 'auto.groupChat_activeHoursAgo', { count: hours });
  }

  return translate(locale, 'auto.groupChat_activeDaysAgo', { count: days });
}
