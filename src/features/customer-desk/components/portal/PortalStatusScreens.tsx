import React from 'react';
import clsx from 'clsx';
import ShieldOutlinedIcon from '@/components/icons/material/ShieldOutlined';
import { EnterpriseButton } from '@/components/ui/EnterpriseButton';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { Theme } from '../../types';
import { portalText } from '../../utils/deskModel';

export function PortalLoading({ theme, locale }: { theme: Theme; locale: string }) {
  const workspace = getWorkspaceStyles(theme);
  const t = (key: string) => portalText(locale, key);
  return (
    <div className={clsx('flex min-h-screen items-center justify-center', workspace.pageBg)} role="status">
      <div className="flex flex-col items-center gap-3">
        <span className="h-7 w-7 animate-spin rounded-full border-2 border-blue-600 border-t-transparent motion-reduce:animate-none" />
        <p className={clsx('text-sm', workspace.textSecondary)}>{t('loading')}</p>
      </div>
    </div>
  );
}

/** The link is wrong, was replaced, or the server could not be reached. */
export function PortalUnavailable({
  theme,
  locale,
  error,
  onRetry,
}: {
  theme: Theme;
  locale: string;
  error: string | null;
  onRetry: () => void;
}) {
  const workspace = getWorkspaceStyles(theme);
  const t = (key: string) => portalText(locale, key);
  return (
    <div className={clsx('flex min-h-screen items-center justify-center px-4', workspace.pageBg)}>
      <div className={clsx('w-full max-w-md rounded-2xl border p-8 text-center', workspace.surfaceRaised)} role="alert">
        <div className={clsx('mx-auto flex h-12 w-12 items-center justify-center rounded-xl border', workspace.badge)}>
          <ShieldOutlinedIcon />
        </div>
        <h1 className={clsx('mt-4 text-xl font-semibold', workspace.textPrimary)}>{t('invalidTitle')}</h1>
        <p className={clsx('mt-2 text-sm leading-6', workspace.textSecondary)}>{t('invalidBody')}</p>
        {error ? <p className={clsx('mt-3 text-xs', workspace.textMuted)}>{error}</p> : null}
        <EnterpriseButton theme={theme} className="mt-5" onClick={onRetry}>
          {t('retry')}
        </EnterpriseButton>
      </div>
    </div>
  );
}
