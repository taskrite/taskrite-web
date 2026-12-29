import React from 'react';
import type { BillingProfile, CheckoutCart, CheckoutQuote, CheckoutStep, EntityId, PaymentProvider } from '../types';
import {
  deriveCheckoutValidation,
  nextStep,
  previousStep,
  providerSupportsCurrency,
  type CheckoutLoadErrors,
} from '../utils/checkoutState';

/** The checkout wizard: active step, chosen billing profile and payment provider, and what is still missing. */
export function useCheckoutFlow({
  cart,
  quote,
  billingProfiles,
  paymentProviders,
  loadErrors,
}: {
  cart: CheckoutCart | null;
  quote: CheckoutQuote | null;
  billingProfiles: BillingProfile[];
  paymentProviders: PaymentProvider[];
  loadErrors?: CheckoutLoadErrors;
}) {
  const [step, setStep] = React.useState<CheckoutStep>('cart');
  const [selectedProfileId, setSelectedProfileId] = React.useState<EntityId | null>(null);
  const [selectedProviderCode, setSelectedProviderCode] = React.useState<string | null>(null);
  const selectedProfile = billingProfiles.find(profile => profile.id === selectedProfileId) ?? null;
  const selectedProvider = paymentProviders.find(provider => provider.code === selectedProviderCode) ?? null;
  const currency = quote?.currency || cart?.currency;
  const validation = React.useMemo(
    () =>
      deriveCheckoutValidation({
        activeStep: step,
        cart,
        quote,
        selectedProfile,
        selectedProvider,
        errors: loadErrors,
      }),
    [cart, loadErrors, quote, selectedProfile, selectedProvider, step],
  );

  // Preselect the default profile, and go back to the billing step when the selected one was deleted.
  React.useEffect(() => {
    if (selectedProfileId != null && !billingProfiles.some(profile => profile.id === selectedProfileId)) {
      setSelectedProfileId(null);
      setStep(current => (current === 'cart' ? current : 'billing'));
      return;
    }
    if (selectedProfileId == null) {
      const defaultProfile = billingProfiles.find(profile => profile.isDefault) ?? billingProfiles[0];
      if (defaultProfile?.id != null) setSelectedProfileId(defaultProfile.id);
    }
  }, [billingProfiles, selectedProfileId]);

  // Preselect the first usable provider, and drop a selection that cannot charge the quoted currency.
  React.useEffect(() => {
    const usableProviders = paymentProviders.filter(provider => providerSupportsCurrency(provider, currency));
    if (selectedProviderCode && !usableProviders.some(provider => provider.code === selectedProviderCode)) {
      setSelectedProviderCode(null);
      setStep(current => (current === 'review' ? 'payment' : current));
      return;
    }
    if (!selectedProviderCode && usableProviders[0]?.code) setSelectedProviderCode(usableProviders[0].code);
  }, [currency, paymentProviders, selectedProviderCode]);

  // A change on the server (price, cart, profile) can invalidate a step the customer already reached.
  React.useEffect(() => {
    if (validation.canGoToStep(step)) return;
    if (validation.canGoToStep('payment')) setStep('payment');
    else if (validation.canGoToStep('billing')) setStep('billing');
    else setStep('cart');
  }, [step, validation]);

  const goToStep = (target: CheckoutStep) => {
    if (validation.canGoToStep(target)) setStep(target);
  };

  return {
    step,
    validation,
    currency,
    selectedProfileId,
    selectedProfile,
    selectProfile: setSelectedProfileId,
    selectedProviderCode,
    selectedProvider,
    selectProvider: setSelectedProviderCode,
    goToStep,
    goToNextStep: () => {
      if (validation.canContinueFrom(step)) goToStep(nextStep(step));
    },
    goToPreviousStep: () => setStep(previousStep(step)),
  };
}
