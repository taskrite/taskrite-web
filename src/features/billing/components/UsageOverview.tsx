import React from 'react';
import clsx from 'clsx';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { BillingUsage } from '../types';
import { billingText, formatNumber, type Translate } from '../utils/billingText';
import {
  formatStorage,
  formatUsagePercent,
  isUnlimitedUsage,
  normalizeMetricKey,
  USAGE_METRICS,
  usagePercent,
  usageTone,
  type UsageTone,
} from '../utils/billingViewModel';
import { BillingPanel, type BillingSectionProps, type Theme } from './BillingPanel';

const USAGE_HINTS: Record<UsageTone, string> = {
  info: 'normal',
  success: 'normal',
  warning: 'approaching',
  danger: 'reached',
};
const USAGE_BAR_COLORS: Partial<Record<UsageTone, string>> = { warning: 'bg-amber-500', danger: 'bg-rose-500' };
const USAGE_TEXT_COLORS: Record<Theme, Partial<Record<UsageTone, string>>> = {
  light: { warning: 'text-amber-700', danger: 'text-rose-700' },
  dark: { warning: 'text-amber-300', danger: 'text-rose-300' },
};

export function UsageOverview({ overview, theme, locale, t }: BillingSectionProps) {
  return (
    <BillingPanel theme={theme} title={billingText(t, 'usage')} description={billingText(t, 'usageDescription')}>
      <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
        {USAGE_METRICS.map(({ key, label }) => (
          <UsageMetric
            key={key}
            usage={overview.usage?.find(item => normalizeMetricKey(item.metricKey) === normalizeMetricKey(key))}
            label={billingText(t, label)}
            storage={key === 'StorageMb'}
            theme={theme}
            locale={locale}
            t={t}
          />
        ))}
      </div>
    </BillingPanel>
  );
}

function UsageMetric({
  usage,
  label,
  storage,
  theme,
  locale,
  t,
}: {
  usage?: BillingUsage;
  label: string;
  storage: boolean;
  theme: Theme;
  locale: string;
  t: Translate;
}) {
  const styles = getWorkspaceStyles(theme);
  const id = React.useId();
  if (!usage)
    return (
      <div>
        <h3 className="text-sm font-medium">{label}</h3>
        <p className={clsx('mt-3 text-sm', styles.textSecondary)}>{billingText(t, 'unavailable')}</p>
      </div>
    );
  const unlimited = isUnlimitedUsage(usage);
  const tone = usageTone(usage);
  const format = (value: number) => (storage ? formatStorage(value, locale) : formatNumber(value, locale));
  const hint = billingText(t, unlimited ? 'unlimited' : USAGE_HINTS[tone]);
  const toneColor = USAGE_TEXT_COLORS[theme][tone] ?? styles.textSecondary;
  const used = usage.usedValue ?? 0;
  return (
    <div className="min-w-0" aria-labelledby={id}>
      <h3 id={id} className="text-sm font-medium">
        {label}
      </h3>
      <p className="mt-2 break-words text-lg font-semibold tabular-nums">
        {format(used)}{' '}
        <span className={clsx('text-sm font-normal', styles.textSecondary)}>
          / {unlimited ? billingText(t, 'unlimited') : format(usage.limitValue!)}
        </span>
      </p>
      {!unlimited && (
        <div
          className={clsx(
            'mt-3 h-1.5 overflow-hidden rounded-full',
            theme === 'dark' ? 'bg-slate-800' : 'bg-slate-100',
          )}
          role="progressbar"
          aria-labelledby={id}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={usagePercent(usage)}
          aria-valuetext={`${format(used)} / ${format(usage.limitValue!)}; ${hint}`}
        >
          <div
            className={clsx('h-full rounded-full', USAGE_BAR_COLORS[tone] ?? 'bg-blue-500')}
            style={{ width: `${usagePercent(usage)}%` }}
          />
        </div>
      )}
      <div className={clsx('mt-2 flex flex-wrap justify-between gap-1 text-xs', toneColor)}>
        <span>{hint}</span>
        {!unlimited && <span>{formatUsagePercent(usage, locale)}</span>}
      </div>
      {!unlimited && tone !== 'danger' && (
        <p className={clsx('mt-1 text-xs', styles.textSecondary)}>
          {billingText(t, 'remaining', { value: format(Math.max(0, usage.limitValue! - used)) })}
        </p>
      )}
    </div>
  );
}
