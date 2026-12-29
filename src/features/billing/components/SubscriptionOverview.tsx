import clsx from 'clsx';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { billingPeriodLabel, billingStatusLabel, billingText, formatMoney } from '../utils/billingText';
import { isFreePlan, normalizeMetricKey } from '../utils/billingViewModel';
import { BillingPanel, type BillingSectionProps } from './BillingPanel';

export function SubscriptionOverview({ overview, theme, locale, t }: BillingSectionProps) {
  const styles = getWorkspaceStyles(theme);
  const free = isFreePlan(overview);
  const enterprise = normalizeMetricKey(overview.deploymentType) === 'enterprise';
  const activeBadge = theme === 'dark' ? 'bg-emerald-500/10 text-emerald-300' : 'bg-emerald-50 text-emerald-700';
  return (
    <BillingPanel theme={theme} title={billingText(t, 'subscription')}>
      <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className={clsx('text-xs', styles.textSecondary)}>{billingText(t, 'currentPlan')}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-3">
            <h3 className="break-words text-2xl font-semibold tracking-tight">
              {overview.planName || overview.planCode || '—'}
            </h3>
            {overview.subscriptionStatus && (
              <span
                className={clsx(
                  'rounded-md px-2 py-1 text-xs font-medium',
                  normalizeMetricKey(overview.subscriptionStatus) === 'active' ? activeBadge : styles.badge,
                )}
              >
                {billingStatusLabel(overview.subscriptionStatus, t)}
              </span>
            )}
          </div>
          <p className={clsx('mt-2 break-words text-sm', styles.textSecondary)}>{overview.accountName || '—'}</p>
        </div>
        <div className="sm:text-right">
          <p className="text-xl font-semibold tabular-nums">
            {enterprise
              ? billingText(t, 'license')
              : formatMoney(overview.priceMonthlyDecimal, overview.currency, locale)}
            {!enterprise && overview.billingPeriod && (
              <span className={clsx('text-sm font-normal', styles.textSecondary)}>
                {' '}
                / {billingPeriodLabel(overview.billingPeriod, t)}
              </span>
            )}
          </p>
          {free && <p className={clsx('mt-1 text-sm', styles.textSecondary)}>{billingText(t, 'noBilling')}</p>}
        </div>
      </div>
      {free && (
        <p className={clsx('mt-5 border-t pt-4 text-sm', styles.border, styles.textSecondary)}>
          {billingText(t, 'freeNote')}
        </p>
      )}
    </BillingPanel>
  );
}
