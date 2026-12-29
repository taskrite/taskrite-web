import { translate, type Locale } from '@/i18n';

type TextValues = Record<string, string | number>;

/** Sprint planning texts (`sprintWorkspace.*`). */
export const createSprintText = (locale: Locale) => (key: string, values?: TextValues) =>
  translate(locale, `sprintWorkspace.${key}`, values);

/** Planning board texts (`backlogBoard.*`). */
export const createBoardText = (locale: Locale) => (key: string, values?: TextValues) =>
  translate(locale, `backlogBoard.${key}`, values);
