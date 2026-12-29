import React from 'react';
import { translate } from '@/i18n';
import { useI18n } from '@/context/LanguageContext';

/** Texts of the user management page, by their key under `ui.userManagement`. */
export function useUserManagementText() {
  const { locale } = useI18n();
  return React.useCallback((key: string) => translate(locale, `ui.userManagement.${key}`), [locale]);
}
