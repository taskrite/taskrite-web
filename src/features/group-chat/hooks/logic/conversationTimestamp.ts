import { translate, type Locale } from '@/i18n';
import { parseBusinessTimestamp } from '@/lib/format/businessTime';
import { getDateLocale } from '@/lib/format/localeFormatting';
import { isSameCalendarDay } from '../../utils/dateFormatting';

const DAY_MS = 86400000;

/** When a conversation last changed: the time today, "yesterday", or the date. */
export function formatConversationTimestamp(value: string | null | undefined, locale: Locale): string {
  if (!value) return '';
  const date = parseBusinessTimestamp(value);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  if (isSameCalendarDay(date, now))
    return date.toLocaleTimeString(getDateLocale(locale), {
      hour: '2-digit',
      minute: '2-digit',
    });
  if (isSameCalendarDay(date, new Date(now.getTime() - DAY_MS))) return translate(locale, 'ui.groupChatPage.yesterday');
  return date.toLocaleDateString(getDateLocale(locale), {
    day: '2-digit',
    month: 'short',
  });
}
