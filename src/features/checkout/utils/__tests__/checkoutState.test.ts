import { deriveCheckoutValidation, isBillingProfileComplete, providerSupportsCurrency } from '../checkoutState';
import type { BillingProfile, CheckoutCart, CheckoutQuote, PaymentProvider } from '../../types';

const cart: CheckoutCart = {
  id: 'cart-1',
  currency: 'USD',
  items: [{ id: 'item-1', planCode: 'premium', planName: 'Premium', billingInterval: 'monthly', quantity: 1 }],
};

const quote: CheckoutQuote = {
  currency: 'USD',
  subtotal: 10,
  discountTotal: 0,
  taxTotal: 2,
  grandTotal: 12,
  changed: false,
};

const profile: BillingProfile = {
  id: 1,
  profileName: 'Company',
  billingType: 'business',
  businessEntityType: 'legal_entity',
  companyName: 'Example Ltd',
  taxNumberMasked: '123******90',
  email: 'billing@example.com',
  countryCode: 'TR',
  city: 'Istanbul',
  addressLine1: 'Address',
};

const provider: PaymentProvider = {
  code: 'stripe',
  displayName: 'Stripe',
  isEnabled: true,
  isConfigured: true,
  supportedCurrencies: ['USD'],
};

describe('checkout state validation', () => {
  it('locks later steps when cart has no server quote', () => {
    const state = deriveCheckoutValidation({
      activeStep: 'cart',
      cart,
      quote: null,
      selectedProfile: null,
      selectedProvider: null,
      errors: { quote: 'Quote failed' },
    });

    expect(state.cartValid).toBe(false);
    expect(state.stepStatuses.billing).toBe('locked');
    expect(state.canGoToStep('review')).toBe(false);
  });

  it('blocks payment and review when no compatible provider is available', () => {
    const state = deriveCheckoutValidation({
      activeStep: 'payment',
      cart,
      quote,
      selectedProfile: profile,
      selectedProvider: null,
    });

    expect(state.cartValid).toBe(true);
    expect(state.billingValid).toBe(true);
    expect(state.paymentValid).toBe(false);
    expect(state.stepStatuses.review).toBe('locked');
  });

  it('blocks carts with yearly interval or seat quantity changes', () => {
    const yearlyState = deriveCheckoutValidation({
      activeStep: 'cart',
      cart: { ...cart, items: [{ ...cart.items![0], billingInterval: 'yearly' }] },
      quote,
      selectedProfile: profile,
      selectedProvider: provider,
    });
    const quantityState = deriveCheckoutValidation({
      activeStep: 'cart',
      cart: { ...cart, items: [{ ...cart.items![0], quantity: 2 }] },
      quote,
      selectedProfile: profile,
      selectedProvider: provider,
    });

    expect(yearlyState.cartValid).toBe(false);
    expect(quantityState.cartValid).toBe(false);
    expect(yearlyState.canGoToStep('billing')).toBe(false);
    expect(quantityState.canGoToStep('billing')).toBe(false);
  });

  it('marks review accessible only when cart, billing, and provider are valid', () => {
    const state = deriveCheckoutValidation({
      activeStep: 'payment',
      cart,
      quote,
      selectedProfile: profile,
      selectedProvider: provider,
    });

    expect(state.reviewValid).toBe(true);
    expect(state.canGoToStep('review')).toBe(true);
  });

  it('validates saved billing profile and provider currency compatibility', () => {
    expect(isBillingProfileComplete(profile)).toBe(true);
    expect(providerSupportsCurrency(provider, 'USD')).toBe(true);
    expect(providerSupportsCurrency(provider, 'TRY')).toBe(false);
  });
});
