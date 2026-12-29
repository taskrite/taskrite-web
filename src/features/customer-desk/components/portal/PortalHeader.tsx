import React from 'react';
import clsx from 'clsx';
import SupportAgentOutlinedIcon from '@/components/icons/material/SupportAgentOutlined';
import AddRoundedIcon from '@/components/icons/material/AddRounded';
import LanguageRoundedIcon from '@/components/icons/material/LanguageRounded';
import ShieldOutlinedIcon from '@/components/icons/material/ShieldOutlined';
import { EnterpriseButton } from '@/components/ui/EnterpriseButton';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { useI18n } from '@/context/LanguageContext';
import { getNextLocale } from '@/i18n';
import { preferenceStorageNotice } from '@/lib/browser/cookies';
import type { Theme } from '../../types';
import { portalText } from '../../utils/deskModel';

export function PortalHeader({
  theme,
  companyName,
  onCreate,
}: {
  theme: Theme;
  companyName: string;
  onCreate: () => void;
}) {
  const { locale, setLocale } = useI18n();
  const workspace = getWorkspaceStyles(theme);
  const t = (key: string, params?: Record<string, string | number>) => portalText(locale, key, params);
  return (
    <header
      className={clsx(
        'sticky top-0 z-20 border-b backdrop-blur',
        workspace.border,
        theme === 'dark' ? 'bg-slate-950/90' : 'bg-white/90',
      )}
    >
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white">
          <SupportAgentOutlinedIcon sx={{ fontSize: 20 }} />
        </span>
        <div className="min-w-0 flex-1">
          <p className={clsx('truncate text-sm font-semibold', workspace.textPrimary)}>{t('brand')}</p>
          <p className={clsx('flex items-center gap-1 truncate text-xs', workspace.textSecondary)}>
            <ShieldOutlinedIcon aria-hidden="true" sx={{ fontSize: 13 }} />
            {t('secureAccess')} · {companyName}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setLocale(getNextLocale(locale))}
          title={`${t('languageTitle')} — ${preferenceStorageNotice(locale)}`}
          className={clsx(
            'inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold',
            workspace.buttonSecondary,
          )}
        >
          <LanguageRoundedIcon sx={{ fontSize: 16 }} />
          <span className="hidden sm:inline">{t('language')}</span>
        </button>
        <EnterpriseButton theme={theme} variant="primary" size="compact" onClick={onCreate}>
          <AddRoundedIcon sx={{ fontSize: 17 }} />
          <span className="hidden sm:inline">{t('newRequest')}</span>
        </EnterpriseButton>
      </div>
    </header>
  );
}
