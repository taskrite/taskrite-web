export type BillingFeature = {
  featureKey?: string;
  isEnabled?: boolean;
  limitValue?: number | null;
};

export type BillingUsage = {
  metricKey?: string;
  usedValue?: number;
  limitValue?: number | null;
  isUnlimited?: boolean;
  isExceeded?: boolean;
};

export type BillingOverview = {
  accountId?: number | null;
  accountName?: string;
  accountSlug?: string;
  deploymentType?: string;
  planCode?: string;
  planName?: string;
  subscriptionStatus?: string;
  currency?: string;
  priceMonthlyDecimal?: number;
  billingPeriod?: string;
  paymentHistory?: BillingPaymentHistoryItem[];
  features?: BillingFeature[];
  usage?: BillingUsage[];
  availablePlans?: BillingPlanSummary[];
};

export type BillingPlanSummary = {
  id?: number;
  code?: string;
  name?: string;
  priceMonthlyDecimal?: number;
  currency?: string;
  billingPeriod?: string;
  description?: string;
};

export type BillingPaymentHistoryItem = {
  id?: number | string;
  paymentDate?: string;
  planName?: string;
  billingPeriod?: string;
  amount?: number;
  currency?: string;
  status?: 'paid' | 'pending' | 'failed' | 'refunded' | string;
  invoiceId?: string | number | null;
  invoiceAvailable?: boolean;
  invoiceUrl?: string | null;
};

export type ChangePlanResult = {
  status?: 'changed' | 'payment_required' | string;
  requiresPayment?: boolean;
  planCode?: string;
  planName?: string;
  priceMonthlyDecimal?: number;
  currency?: string;
  checkoutUrl?: string | null;
  callbackUrl?: string | null;
  overview?: BillingOverview | null;
};
