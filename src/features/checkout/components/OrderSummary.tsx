import React from 'react';
import clsx from 'clsx';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { CheckoutCart, CheckoutQuote } from '../types';
import { formatCheckoutCurrency, includedUsers } from '../utils/cartQuote';
import { insetClass, panelClass, type ThemeMode } from '../utils/checkoutStyles';
import type { CheckoutText } from '../utils/checkoutText';
import { CreditCardIcon } from './CheckoutIcons';

export function OrderSummary({
  theme,
  locale,
  text,
  cart,
  quote,
}: {
  theme: ThemeMode;
  locale: string;
  text: CheckoutText;
  cart: CheckoutCart | null;
  quote: CheckoutQuote | null;
}) {
  const workspace = getWorkspaceStyles(theme);
  const firstItem = cart?.items?.[0];
  const hasPlan = Boolean(firstItem);
  const usersIncluded = firstItem ? includedUsers(firstItem, quote, 0) : null;
  const taxLabel = quote?.taxLabel || (quote?.taxRate != null ? text.taxWithRate(quote.taxRate) : text.tax);
  return (
    <aside className={clsx('h-fit rounded-xl border p-5 xl:sticky xl:top-20', panelClass(theme), workspace.border)}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className={clsx('text-base font-semibold', workspace.textPrimary)}>{text.orderSummary}</h2>
          <p className={clsx('mt-1 text-xs', workspace.textSecondary)}>{text.billedMonthly}</p>
        </div>
        <CreditCardIcon className={clsx('h-5 w-5', workspace.textMuted)} />
      </div>
      <div className={clsx('mt-5 rounded-lg border p-4', workspace.border, insetClass(theme))}>
        <div className={clsx('text-sm font-semibold', workspace.textPrimary)}>
          {firstItem?.planName || firstItem?.planCode || text.noPlanSelected}
        </div>
        <p className={clsx('mt-1 text-xs leading-5', workspace.textSecondary)}>{text.monthlySubscription}</p>
        {hasPlan ? (
          <div className={clsx('mt-3 space-y-1 text-xs', workspace.textMuted)}>
            {usersIncluded != null ? <div>{text.upToUsers(usersIncluded)}</div> : null}
            <div>{text.noPerUserCharges}</div>
          </div>
        ) : null}
      </div>
      {hasPlan && quote ? (
        <div className="mt-5 space-y-3">
          <SummaryLine
            label={text.planPrice}
            value={formatCheckoutCurrency(quote.subtotal, quote.currency, locale)}
            theme={theme}
          />
          <SummaryLine
            label={text.discounts}
            value={formatCheckoutCurrency(quote.discountTotal, quote.currency, locale)}
            theme={theme}
          />
          <SummaryLine
            label={taxLabel}
            value={formatCheckoutCurrency(quote.taxTotal, quote.currency, locale)}
            theme={theme}
          />
          <div className={clsx('border-t pt-4', workspace.border)}>
            <SummaryLine
              label={text.total}
              value={formatCheckoutCurrency(quote.grandTotal, quote.currency, locale)}
              theme={theme}
              strong
            />
          </div>
        </div>
      ) : (
        <div
          className={clsx(
            'mt-5 rounded-lg border border-dashed px-4 py-3 text-sm',
            workspace.border,
            workspace.textSecondary,
          )}
        >
          {text.emptySummary}
        </div>
      )}
      {hasPlan ? (
        <p className={clsx('mt-5 text-xs leading-5', workspace.textSecondary)}>
          {quote?.renewalText || text.renewalInfo}
        </p>
      ) : null}
    </aside>
  );
}

function SummaryLine({
  theme,
  label,
  value,
  strong,
}: {
  theme: ThemeMode;
  label: string;
  value: React.ReactNode;
  strong?: boolean;
}) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span
        className={clsx(
          strong ? 'text-sm font-semibold' : 'text-sm',
          strong ? workspace.textPrimary : workspace.textSecondary,
        )}
      >
        {label}
      </span>
      <span className={clsx(strong ? 'text-xl font-semibold' : 'text-sm font-medium', workspace.textPrimary)}>
        {value}
      </span>
    </div>
  );
}
