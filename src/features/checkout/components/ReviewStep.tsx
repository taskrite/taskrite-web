import React from 'react';
import clsx from 'clsx';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { BillingProfile, CheckoutQuote, PaymentProvider } from '../types';
import { billingRecipientName } from '../utils/billingProfileForm';
import { formatCheckoutCurrency } from '../utils/cartQuote';
import { insetClass, type ThemeMode } from '../utils/checkoutStyles';
import type { CheckoutText } from '../utils/checkoutText';
import { SectionTitle } from './CheckoutPrimitives';

export function ReviewStep({
  theme,
  locale,
  text,
  quote,
  profile,
  provider,
  noProvider,
  onEditBilling,
}: {
  theme: ThemeMode;
  locale: string;
  text: CheckoutText;
  quote: CheckoutQuote | null;
  profile: BillingProfile | null;
  provider: PaymentProvider | null;
  noProvider: boolean;
  onEditBilling: () => void;
}) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <div className="space-y-5 p-5 sm:p-6">
      <SectionTitle theme={theme} title={text.finalReview} description={text.finalReviewDescription} />
      <div className="grid gap-4 lg:grid-cols-3">
        <ReviewCard theme={theme} title={text.order}>
          <InfoLine
            label={text.subtotal}
            value={formatCheckoutCurrency(quote?.subtotal, quote?.currency, locale)}
            theme={theme}
          />
          <InfoLine
            label={text.tax}
            value={formatCheckoutCurrency(quote?.taxTotal, quote?.currency, locale)}
            theme={theme}
          />
          <InfoLine
            label={text.total}
            value={formatCheckoutCurrency(quote?.grandTotal, quote?.currency, locale)}
            theme={theme}
            strong
          />
        </ReviewCard>
        <ReviewCard
          theme={theme}
          title={text.billingRecipient}
          action={
            <button
              type="button"
              onClick={onEditBilling}
              className={clsx('text-xs font-semibold', theme === 'dark' ? 'text-blue-300' : 'text-blue-700')}
            >
              {text.edit}
            </button>
          }
        >
          <InfoLine label={text.profile} value={profile?.profileName || '-'} theme={theme} />
          <InfoLine label={text.recipient} value={profile ? billingRecipientName(profile, text) : '-'} theme={theme} />
          <InfoLine label={text.taxId} value={profile?.taxNumberMasked || '-'} theme={theme} />
        </ReviewCard>
        <ReviewCard theme={theme} title={text.payment}>
          <InfoLine
            label={text.provider}
            value={noProvider ? text.noProviderConfigured : provider?.displayName || '-'}
            theme={theme}
          />
          <InfoLine
            label={text.status}
            value={noProvider ? text.pendingConfiguration : text.readyForPreparation}
            theme={theme}
          />
          <p className={clsx('mt-3 text-xs leading-5', workspace.textSecondary)}>{text.noActivationBeforePayment}</p>
        </ReviewCard>
      </div>
    </div>
  );
}

function ReviewCard({
  theme,
  title,
  action,
  children,
}: {
  theme: ThemeMode;
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <section className={clsx('rounded-lg border p-4', workspace.border, insetClass(theme))}>
      <div className="flex items-center justify-between gap-3">
        <h3 className={clsx('text-sm font-semibold', workspace.textPrimary)}>{title}</h3>
        {action}
      </div>
      <div className="mt-4 space-y-3">{children}</div>
    </section>
  );
}

function InfoLine({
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
    <div className="flex justify-between gap-3 text-sm">
      <span className={workspace.textMuted}>{label}</span>
      <span className={clsx('text-right', strong ? `font-semibold ${workspace.textPrimary}` : workspace.textSecondary)}>
        {value}
      </span>
    </div>
  );
}
