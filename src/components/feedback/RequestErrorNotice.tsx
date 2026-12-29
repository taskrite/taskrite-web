import React from 'react';
import EnterpriseState from './EnterpriseState';
import { useI18n } from '@/context/LanguageContext';
export default function RequestErrorNotice({
  source,
  status,
  onRetry,
}: {
  source: 'clockwork' | 'calendar' | 'chat' | 'chatMessages' | 'gitlab' | 'departments' | 'product';
  status?: number;
  onRetry?: () => void;
}) {
  const { t } = useI18n();
  const description =
    status === 403
      ? 'reliability.forbidden'
      : status === 401
        ? 'reliability.session'
        : status === 404 || status === 410
          ? 'adminWave.recordUnavailable'
          : 'reliability.preserved';
  return (
    <EnterpriseState
      variant="error"
      title={t(source === 'product' ? 'adminWave.loadFailed' : `reliability.${source}`)}
      description={t(description)}
      actions={
        onRetry && (
          <button type="button" className="rounded-md bg-blue-600 px-4 py-2 text-sm text-white" onClick={onRetry}>
            {t('notificationBell.retry')}
          </button>
        )
      }
    />
  );
}
