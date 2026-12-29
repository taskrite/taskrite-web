export type EntityId = string | number;

export type BillingInterval = 'monthly' | 'yearly';
export type BillingProfileType = 'individual' | 'business';
export type BusinessEntityType = 'real_person' | 'legal_entity';
export type TaxNumberType = 'tckn' | 'vkn';

export type CheckoutStep = 'cart' | 'billing' | 'payment' | 'review';

export type CheckoutCartItem = {
  id?: EntityId;
  planId?: EntityId | null;
  planCode?: string;
  planName?: string;
  description?: string;
  billingInterval?: BillingInterval | string;
  quantity?: number;
  currency?: string;
  unitPrice?: number;
  subtotal?: number;
  includedUsers?: number | null;
  features?: BillingPlanFeature[];
};

export type BillingPlanFeature = {
  featureKey?: string;
  isEnabled?: boolean;
  limitValue?: number | null;
};

export type CheckoutCart = {
  id?: EntityId | null;
  status?: string;
  currency?: string;
  items?: CheckoutCartItem[];
  expiresAt?: string | null;
};

export type CheckoutQuoteLine = {
  id?: EntityId;
  label?: string;
  description?: string;
  quantity?: number;
  unitPrice?: number;
  subtotal?: number;
  taxTotal?: number;
  taxRate?: number | null;
  taxLabel?: string | null;
  total?: number;
  includedUsers?: number | null;
  features?: BillingPlanFeature[];
};

export type CheckoutQuote = {
  currency?: string;
  subtotal?: number;
  discountTotal?: number;
  taxTotal?: number;
  taxRate?: number | null;
  taxLabel?: string | null;
  grandTotal?: number;
  renewalText?: string | null;
  changed?: boolean;
  lines?: CheckoutQuoteLine[];
};

export type BillingProfile = {
  id?: EntityId;
  profileName?: string;
  billingType: BillingProfileType;
  businessEntityType?: BusinessEntityType | null;
  firstName?: string;
  lastName?: string;
  companyName?: string;
  taxOffice?: string;
  taxNumberType?: TaxNumberType | null;
  taxNumberMasked?: string | null;
  taxNumberLast4?: string | null;
  email?: string;
  phone?: string;
  countryCode?: string;
  city?: string;
  district?: string;
  addressLine1?: string;
  addressLine2?: string;
  postalCode?: string;
  isDefault?: boolean;
};

export type BillingProfilePayload = Omit<BillingProfile, 'id' | 'taxNumberMasked' | 'taxNumberLast4'> & {
  taxNumber?: string;
  taxNumberMasked?: string | null;
  replaceTaxNumber?: boolean;
};

export type PaymentProvider = {
  code: string;
  displayName: string;
  description?: string;
  isEnabled?: boolean;
  isConfigured?: boolean;
  supportedCurrencies?: string[];
  supportedPaymentMethods?: string[];
  sortOrder?: number;
};

export type CreateOrderPayload = {
  cartId?: EntityId | null;
  billingProfileId: EntityId;
  providerCode?: string | null;
  idempotencyKey: string;
};

export type CheckoutOrder = {
  id?: EntityId;
  orderNumber?: string;
  status?: string;
  currency?: string;
  grandTotal?: number;
};

export type CheckoutData = {
  cart: CheckoutCart | null;
  quote: CheckoutQuote | null;
  billingProfiles: BillingProfile[];
  paymentProviders: PaymentProvider[];
};
