import clsx from 'clsx';
import { isSaaSDeployment } from '@/config/deployment';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { billingPeriodLabel, billingText, formatMoney } from '../utils/billingText';
import { normalizeMetricKey } from '../utils/billingViewModel';
import { getPublishedPlans } from '../utils/planCatalog';
import { BillingPanel, type BillingSectionProps } from './BillingPanel';

export function AvailablePlans({ overview, theme, locale, t }: BillingSectionProps) {
  const otherPlans = getPublishedPlans(overview, isSaaSDeployment).filter(
    plan => normalizeMetricKey(plan.code) !== normalizeMetricKey(overview.planCode),
  );
  const styles = getWorkspaceStyles(theme);
  if (!otherPlans.length)
    return normalizeMetricKey(overview.planCode) === 'free' ? (
      <p className={clsx('px-1 text-sm', styles.textSecondary)}>{billingText(t, 'noOtherPlans')}</p>
    ) : null;
  return (
    <BillingPanel title={billingText(t, 'plans')} theme={theme}>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {otherPlans.map(plan => (
          <div key={plan.code} className={clsx('rounded-lg border p-4', styles.border)}>
            <h3 className="font-semibold">{plan.name || plan.code}</h3>
            <p className="mt-1 text-sm">
              {formatMoney(plan.priceMonthlyDecimal, plan.currency, locale)}
              {plan.billingPeriod && ` / ${billingPeriodLabel(plan.billingPeriod, t)}`}
            </p>
            {plan.description && <p className={clsx('mt-2 text-sm', styles.textSecondary)}>{plan.description}</p>}
          </div>
        ))}
      </div>
    </BillingPanel>
  );
}
