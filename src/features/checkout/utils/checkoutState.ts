import type {
  BillingProfile,
  CheckoutCart,
  CheckoutCartItem,
  CheckoutQuote,
  CheckoutStep,
  PaymentProvider,
} from '../types';

export type CheckoutLoadErrors = {
  plan?: string | null;
  cart?: string | null;
  quote?: string | null;
  billingProfiles?: string | null;
  paymentProviders?: string | null;
};

export type CheckoutStepStatus = 'locked' | 'available' | 'active' | 'completed';

/** The first step that keeps the order from being placed; `message` is set when the server explained why. */
export type CheckoutBlocker = { step: Exclude<CheckoutStep, 'review'>; message: string | null };

export type CheckoutValidationState = {
  cartValid: boolean;
  billingValid: boolean;
  paymentValid: boolean;
  reviewValid: boolean;
  blocker: CheckoutBlocker | null;
  stepStatuses: Record<CheckoutStep, CheckoutStepStatus>;
  canGoToStep: (step: CheckoutStep) => boolean;
  canContinueFrom: (step: CheckoutStep) => boolean;
};

const CHECKOUT_STEPS: CheckoutStep[] = ['cart', 'billing', 'payment', 'review'];

export function nextStep(step: CheckoutStep): CheckoutStep {
  return CHECKOUT_STEPS[CHECKOUT_STEPS.indexOf(step) + 1] ?? step;
}

export function previousStep(step: CheckoutStep): CheckoutStep {
  return CHECKOUT_STEPS[CHECKOUT_STEPS.indexOf(step) - 1] ?? step;
}

const hasText = (value: unknown) => Boolean(String(value ?? '').trim());

export function isBillingProfileComplete(profile: BillingProfile | null | undefined) {
  if (!profile) return false;
  const commonFields = [profile.profileName, profile.email, profile.countryCode, profile.city, profile.addressLine1];
  if (!commonFields.every(hasText)) return false;

  const hasPersonName = hasText(profile.firstName) && hasText(profile.lastName);
  if (profile.billingType === 'individual') return hasPersonName;
  if (profile.billingType !== 'business') return false;
  if (profile.businessEntityType === 'legal_entity') {
    return hasText(profile.companyName) && Boolean(profile.taxNumberMasked || profile.taxNumberLast4);
  }
  return hasPersonName && hasText(profile.companyName);
}

/** Checkout sells single monthly subscriptions; yearly billing and seat quantities are not offered. */
function isOrderableItem(item: CheckoutCartItem) {
  const hasPlan = Boolean(item.planCode || item.planId || item.planName);
  const interval = String(item.billingInterval || 'monthly')
    .trim()
    .toLowerCase();
  return hasPlan && interval === 'monthly' && (item.quantity ?? 1) === 1;
}

export function providerSupportsCurrency(provider: PaymentProvider | null | undefined, currency?: string | null) {
  if (!provider?.isEnabled || !provider.isConfigured) return false;
  const supported = provider.supportedCurrencies ?? [];
  if (supported.length === 0 || !currency) return true;
  return supported.some(item => item.toUpperCase() === currency.toUpperCase());
}

export function deriveCheckoutValidation({
  activeStep,
  cart,
  quote,
  selectedProfile,
  selectedProvider,
  errors,
}: {
  activeStep: CheckoutStep;
  cart: CheckoutCart | null;
  quote: CheckoutQuote | null;
  selectedProfile: BillingProfile | null;
  selectedProvider: PaymentProvider | null;
  errors?: CheckoutLoadErrors | null;
}): CheckoutValidationState {
  const items = cart?.items ?? [];
  const quoteValid = Boolean(quote && !quote.changed && !errors?.quote && !errors?.cart && !errors?.plan);
  const cartValid = items.length > 0 && items.every(isOrderableItem) && quoteValid;
  const billingValid = cartValid && isBillingProfileComplete(selectedProfile);
  const paymentValid = billingValid && providerSupportsCurrency(selectedProvider, quote?.currency || cart?.currency);
  // Each step needs the one before it, so a valid payment step means the whole order can be reviewed.
  const reviewValid = paymentValid;

  const completed: Record<CheckoutStep, boolean> = {
    cart: cartValid,
    billing: billingValid,
    payment: paymentValid,
    review: reviewValid,
  };
  const reachable: Record<CheckoutStep, boolean> = {
    cart: true,
    billing: cartValid,
    payment: billingValid,
    review: paymentValid,
  };

  const statusOf = (step: CheckoutStep): CheckoutStepStatus => {
    if (step === activeStep) return 'active';
    if (!reachable[step]) return 'locked';
    return completed[step] ? 'completed' : 'available';
  };

  let blocker: CheckoutBlocker | null = null;
  if (!cartValid) blocker = { step: 'cart', message: errors?.plan || errors?.cart || errors?.quote || null };
  else if (!billingValid) blocker = { step: 'billing', message: null };
  else if (!paymentValid) blocker = { step: 'payment', message: null };

  return {
    cartValid,
    billingValid,
    paymentValid,
    reviewValid,
    blocker,
    stepStatuses: {
      cart: statusOf('cart'),
      billing: statusOf('billing'),
      payment: statusOf('payment'),
      review: statusOf('review'),
    },
    canGoToStep: step => reachable[step],
    canContinueFrom: step => completed[step],
  };
}
