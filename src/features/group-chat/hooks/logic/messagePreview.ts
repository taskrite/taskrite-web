import type { Locale } from '@/i18n';
import { getDateLocale } from '@/lib/format/localeFormatting';
import { formatFileSize, formatLastMessagePreview, parseEmbedMessage } from '../../utils/messages/messageFormatting';
import { stripInlineFormatting } from '../../utils/messages/messageInlineFormat';

/** One line for search results: cards by their title, text without its formatting marks. */
export const searchPreview = (text: string, locale: Locale): string =>
  parseEmbedMessage(text) ? formatLastMessagePreview(text, locale) : stripInlineFormatting(text);

/** One line for the pinned bar: text is kept as written, on one line. */
export const pinnedPreview = (text: string, locale: Locale): string =>
  parseEmbedMessage(text) ? formatLastMessagePreview(text, locale) : text.replace(/\s+/g, ' ').trim();

export const fileSizeLabel = (size: number | string | undefined, locale: Locale): string =>
  formatFileSize(size, getDateLocale(locale));
