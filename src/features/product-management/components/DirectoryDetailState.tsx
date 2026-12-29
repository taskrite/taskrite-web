import React from 'react';
import EnterpriseState from '@/components/feedback/EnterpriseState';
import { useI18n } from '@/context/LanguageContext';
import type { DetailStatus } from '../api/directoryDetail';
import { ProductDetailSkeleton } from './ProductManagementUi';

export default function DirectoryDetailState({
  theme,
  status,
  onRetry,
}: {
  theme: 'light' | 'dark';
  status: DetailStatus;
  onRetry: () => void;
}) {
  const { t } = useI18n();
  if (status === 'loading')
    return (
      <div
        role="status"
        aria-label={t('enterpriseUi.detail.loading')}
        className="rounded-md border border-[var(--tr-border-default)] p-5"
      >
        <span className="sr-only">{t('enterpriseUi.detail.loading')}</span>
        <ProductDetailSkeleton theme={theme} />
      </div>
    );
  return (
    <EnterpriseState
      variant="error"
      title={t(`enterpriseUi.detail.${status}`)}
      description={t('enterpriseUi.detail.hint')}
      actions={
        status === 'error' ? (
          <button
            type="button"
            onClick={onRetry}
            className="rounded-md bg-blue-600 px-3 py-2 text-sm font-semibold text-white"
          >
            {t('enterpriseUi.detail.retry')}
          </button>
        ) : undefined
      }
    />
  );
}
