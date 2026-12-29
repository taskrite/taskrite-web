import { translate } from '@/i18n';

export type TextValues = Record<string, string | number>;

/** Text of the chat side panels (details, members and shared items). */
export const chatPanelText = (locale: string, key: string, values?: TextValues) =>
  translate(locale, `chatPanels.${key}`, values);
