import { useI18n } from '@/context/LanguageContext';

/** Picks the Turkish or English text of the call screens. */
export function useCallCopy() {
  const { locale } = useI18n();
  return (tr: string, en: string) => (locale.startsWith('tr') ? tr : en);
}
