import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { preferenceStorageNotice } from '@/lib/browser/cookies';

export function AuthLocaleSwitch() {
  const { locale, setLocale } = useI18n();
  return (
    <nav
      aria-label={locale === 'tr' ? 'Dil' : 'Language'}
      className="relative z-10 flex flex-wrap items-center justify-end gap-1 px-4 pt-4"
    >
      <span className="mr-2 text-xs text-slate-500 dark:text-slate-300">{preferenceStorageNotice(locale)}</span>
      {(['tr', 'en'] as const).map(language => (
        <button
          key={language}
          type="button"
          lang={language}
          aria-label={language === 'tr' ? 'Türkçe' : 'English'}
          aria-pressed={locale === language}
          onClick={() => setLocale(language)}
          className={`min-h-10 min-w-11 rounded-lg border px-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500 ${locale === language ? 'border-blue-500 bg-blue-600 text-white' : 'border-slate-500 bg-slate-800 text-slate-100 hover:bg-slate-700'}`}
        >
          {language.toUpperCase()}
        </button>
      ))}
    </nav>
  );
}
