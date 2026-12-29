import { translate } from '@/i18n';
import React from 'react';
import type { BillingOverview } from '@/features/billing/types';
import { useI18n } from '@/context/LanguageContext';

export default function AccountPlanSummary({
  overview,
  accountName,
  atProductLimit,
}: {
  overview: BillingOverview;
  accountName: string;
  atProductLimit: boolean;
}) {
  const { locale } = useI18n();
  const tr = locale === 'tr';
  const labels: Record<string, string> = tr
    ? { MaxProducts: 'Ürün', MaxUsers: 'Kullanıcı', MaxDepartments: 'Departman', StorageMb: 'Depolama' }
    : { MaxProducts: 'Products', MaxUsers: 'Users', MaxDepartments: 'Departments', StorageMb: 'Storage' };
  const upload = overview.features?.find(feature => feature.featureKey === 'MaxUploadFileMb');
  const usage = overview.usage?.filter(item => item.metricKey && labels[item.metricKey]) ?? [];
  const exceeded = usage.filter(
    item =>
      item.isExceeded ||
      (!item.isUnlimited && item.limitValue != null && item.usedValue != null && item.usedValue >= item.limitValue),
  );
  const nearLimit = usage.some(
    item =>
      !item.isUnlimited &&
      item.limitValue != null &&
      item.limitValue > 0 &&
      item.usedValue != null &&
      item.usedValue / item.limitValue >= 0.8 &&
      item.usedValue < item.limitValue,
  );
  const number = new Intl.NumberFormat(locale);
  const limit = (value: number | null | undefined, unlimited = false) =>
    unlimited || value === null
      ? translate(locale, 'ui.accountPlanSummary.unlimited')
      : value == null
        ? '—'
        : number.format(value);
  return (
    <section
      aria-label={`${translate(locale, 'ui.accountPlanSummary.companyPlanQuotas')}: ${accountName || overview.accountName || ''}`}
      className="mb-4 space-y-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-3 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-200"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 className="font-semibold text-slate-900 dark:text-slate-100">{overview.planName || 'Plan'}</h2>
        {overview.subscriptionStatus && (
          <span className="capitalize">
            {overview.subscriptionStatus.toLowerCase() === 'active'
              ? translate(locale, 'ui.accountPlanSummary.active')
              : overview.subscriptionStatus}
          </span>
        )}
      </div>
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-2">
        {usage.map(item => {
          const percentage =
            !item.isUnlimited && item.limitValue != null && item.limitValue > 0 && item.usedValue != null
              ? Math.max(0, Math.min(100, (item.usedValue / item.limitValue) * 100))
              : null;
          return (
            <li key={item.metricKey} className="space-y-1 rounded-md bg-white p-2 dark:bg-slate-900">
              <div>
                {labels[item.metricKey!]}:{' '}
                <span className="block font-medium tabular-nums">
                  {item.usedValue == null ? '—' : number.format(item.usedValue)} /{' '}
                  {limit(item.limitValue, item.isUnlimited)}
                  {item.metricKey === 'StorageMb' ? ' MB' : ''}
                </span>
              </div>
              {percentage != null && (
                <meter
                  className="block w-full"
                  aria-label={labels[item.metricKey!]}
                  min={0}
                  max={100}
                  low={80}
                  high={95}
                  optimum={0}
                  value={percentage}
                />
              )}
            </li>
          );
        })}
        {upload?.isEnabled && (
          <li className="space-y-1 rounded-md bg-white p-2 dark:bg-slate-900">
            {translate(locale, 'ui.accountPlanSummary.singleFile')}:{' '}
            <span className="block font-medium tabular-nums">
              {limit(upload.limitValue)}
              {upload.limitValue != null ? ' MB' : ''}
            </span>
          </li>
        )}
      </ul>
      {(atProductLimit || exceeded.length > 0) && (
        <p role="status" className="w-full text-amber-800 dark:text-amber-300">
          {atProductLimit
            ? translate(locale, 'ui.accountPlanSummary.productLimitReachedContact')
            : translate(locale, 'ui.accountPlanSummary.usageLimitHasBeen')}
        </p>
      )}
      {!atProductLimit && !exceeded.length && nearLimit && (
        <p role="status" className="text-amber-800 dark:text-amber-300">
          {translate(locale, 'ui.accountPlanSummary.leastOnePlanQuota')}
        </p>
      )}
    </section>
  );
}
