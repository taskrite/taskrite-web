import clsx from 'clsx';
import ReceiptLong from '@/components/icons/material/ReceiptLong';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { safeHttpUrl } from '@/lib/security/navigationSecurity';
import {
  billingPeriodLabel,
  billingStatusLabel,
  billingText,
  formatMoney,
  formatPaymentDate,
} from '../utils/billingText';
import { isFreePlan } from '../utils/billingViewModel';
import { BillingPanel, type BillingSectionProps } from './BillingPanel';

export function BillingHistory({ overview, theme, locale, t }: BillingSectionProps) {
  const styles = getWorkspaceStyles(theme);
  const payments = overview.paymentHistory ?? [];
  if (!payments.length)
    return (
      <div className={clsx('flex items-start gap-3 border-t px-1 pt-5 text-sm', styles.border, styles.textSecondary)}>
        <ReceiptLong fontSize="small" />
        <div>
          <h2 className={clsx('font-medium', styles.textPrimary)}>{billingText(t, 'history')}</h2>
          <p className="mt-1">{billingText(t, isFreePlan(overview) ? 'noPayments' : 'noHistory')}</p>
        </div>
      </div>
    );
  return (
    <BillingPanel title={billingText(t, 'history')} theme={theme}>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className={styles.textSecondary}>
            <tr>
              {['date', 'plan', 'amount', 'status', 'invoice'].map(key => (
                <th key={key} className="whitespace-nowrap py-3 pr-5 font-medium">
                  {billingText(t, key)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {payments.map((payment, index) => {
              const url = payment.invoiceAvailable ? safeHttpUrl(payment.invoiceUrl) : null;
              return (
                <tr key={payment.id ?? index} className={clsx('border-t', styles.border)}>
                  <td className="whitespace-nowrap py-4 pr-5">{formatPaymentDate(payment.paymentDate, locale)}</td>
                  <td className="py-4 pr-5">
                    {payment.planName || '—'}
                    {payment.billingPeriod && (
                      <span className={clsx('block text-xs', styles.textSecondary)}>
                        {billingPeriodLabel(payment.billingPeriod, t)}
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap py-4 pr-5 tabular-nums">
                    {formatMoney(payment.amount, payment.currency, locale)}
                  </td>
                  <td className="py-4 pr-5">{billingStatusLabel(payment.status, t)}</td>
                  <td className="py-4">
                    {url ? (
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={clsx(
                          'whitespace-nowrap underline underline-offset-4 focus-visible:outline focus-visible:outline-2',
                          theme === 'dark' ? 'text-blue-300' : 'text-blue-700',
                        )}
                      >
                        {billingText(t, 'invoice')}
                      </a>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </BillingPanel>
  );
}
