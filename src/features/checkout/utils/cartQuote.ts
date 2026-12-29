import { BILLING_DISPLAY_CURRENCY, normalizeMetricKey } from '@/features/billing/utils/billingViewModel';
import type { BillingPlanFeature, CheckoutCartItem, CheckoutQuote, CheckoutQuoteLine } from '../types';

const MAX_USERS_FEATURE = 'maxusers';
const MAX_VISIBLE_FEATURES = 6;

const isMaxUsersFeature = (feature: BillingPlanFeature) => normalizeMetricKey(feature.featureKey) === MAX_USERS_FEATURE;

/** The server quote line of a cart item: matched by id, otherwise by position. */
export function quoteLineForItem(
  quote: CheckoutQuote | null,
  item: CheckoutCartItem,
  index: number,
): CheckoutQuoteLine | undefined {
  return (
    quote?.lines?.find(line => line.id != null && item.id != null && String(line.id) === String(item.id)) ??
    quote?.lines?.[index]
  );
}

export function planFeatures(item: CheckoutCartItem, quote: CheckoutQuote | null, index: number): BillingPlanFeature[] {
  return quoteLineForItem(quote, item, index)?.features ?? item.features ?? [];
}

export function includedUsers(item: CheckoutCartItem, quote: CheckoutQuote | null, index: number): number | null {
  return (
    quoteLineForItem(quote, item, index)?.includedUsers ??
    item.includedUsers ??
    planFeatures(item, quote, index).find(isMaxUsersFeature)?.limitValue ??
    null
  );
}

/** Enabled features worth listing; the user limit has its own line in the cart. */
export function highlightedFeatures(features: BillingPlanFeature[]) {
  return features
    .filter(feature => feature.isEnabled !== false && !isMaxUsersFeature(feature))
    .slice(0, MAX_VISIBLE_FEATURES);
}

export function formatCheckoutCurrency(value?: number | null, currency = BILLING_DISPLAY_CURRENCY, locale = 'tr') {
  return new Intl.NumberFormat(locale === 'tr' ? 'tr-TR' : 'en-US', {
    style: 'currency',
    currency: currency || BILLING_DISPLAY_CURRENCY,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value ?? 0);
}
