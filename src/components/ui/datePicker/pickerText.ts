import { translateFor } from '@/i18n';

export function isTurkishLocale(locale: unknown) {
  if (typeof locale === 'string') return locale.toLowerCase().startsWith('tr');
  if (typeof locale === 'object' && locale !== null && 'code' in locale)
    return String((locale as { code?: string }).code).startsWith('tr');
  // Most pickers do not pass a locale; follow the interface language the app keeps on <html lang>.
  return typeof document !== 'undefined' && document.documentElement.lang.toLowerCase().startsWith('tr');
}

export function pickerText(isTr: boolean) {
  return {
    clear: translateFor(isTr, 'ui.datePicker.clear'),
    today: translateFor(isTr, 'ui.datePicker.today'),
    previousMonth: translateFor(isTr, 'ui.datePicker.previousMonth'),
    nextMonth: translateFor(isTr, 'ui.datePicker.nextMonth'),
    datePlaceholder: translateFor(isTr, 'ui.datePicker.ddMmYyyy'),
    openCalendar: (label: string) => translateFor(isTr, 'ui.datePicker.openCalendar', { label }),
  };
}

/** Monday-first short weekday names in the picker's language ("Pzt" / "Mon"). */
export function weekdayNames(isTurkish: boolean) {
  const format = new Intl.DateTimeFormat(isTurkish ? 'tr-TR' : 'en-US', { weekday: 'short' });
  // 2024-01-01 was a Monday.
  return Array.from({ length: 7 }, (_, index) => format.format(new Date(2024, 0, 1 + index)));
}
