import React from 'react';
import { translate } from '@/i18n';
import { useI18n } from '@/context/LanguageContext';

/** Texts of the profile page, by their key under `ui.profile`. */
export function useProfileText() {
  const { locale } = useI18n();
  return React.useCallback((key: string) => translate(locale, `ui.profile.${key}`), [locale]);
}
