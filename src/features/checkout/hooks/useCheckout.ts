import React from 'react';
import { getApiErrorMessage } from '@/lib/api/apiErrors';
import { fetchBillingOverview } from '@/features/billing/api/billingApi';
import {
  addCheckoutCartItem,
  createCheckoutOrder,
  deleteBillingProfile,
  deleteCheckoutCartItem,
  fetchBillingProfiles,
  fetchCheckoutCart,
  fetchCheckoutQuote,
  fetchPaymentProviders,
  saveBillingProfile,
  setDefaultBillingProfile,
} from '../api/checkoutApi';
import type { CheckoutLoadErrors } from '../utils/checkoutState';
import type { BillingProfilePayload, CheckoutData, CreateOrderPayload, EntityId } from '../types';

const EMPTY_CHECKOUT: CheckoutData = { cart: null, quote: null, billingProfiles: [], paymentProviders: [] };

const describeError = (error: unknown) => getApiErrorMessage(error, { operation: 'billing.manage' });

/** Loads every part of the page independently, so one failing request does not hide the others. */
async function loadCheckoutData(): Promise<{ data: CheckoutData; errors: CheckoutLoadErrors }> {
  const errors: CheckoutLoadErrors = {};
  const load = async <T>(part: keyof CheckoutLoadErrors, request: Promise<T>, fallback: T) => {
    try {
      return await request;
    } catch (error) {
      errors[part] = describeError(error);
      return fallback;
    }
  };
  const [cart, quote, billingProfiles, paymentProviders] = await Promise.all([
    load('cart', fetchCheckoutCart(), null),
    load('quote', fetchCheckoutQuote(), null),
    load('billingProfiles', fetchBillingProfiles(), []),
    load('paymentProviders', fetchPaymentProviders(), []),
  ]);
  return { data: { cart, quote, billingProfiles, paymentProviders }, errors };
}

export function useCheckout(planCode?: string | null) {
  const [data, setData] = React.useState<CheckoutData>(EMPTY_CHECKOUT);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isSaving, setIsSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [loadErrors, setLoadErrors] = React.useState<CheckoutLoadErrors>({});
  const addedPlanRef = React.useRef<string | null>(null);

  /** Puts the plan named in the page link into the cart, once per plan. Resolves to the reason when it is not offered. */
  const addRequestedPlan = React.useCallback(async (requestedPlan: string) => {
    const overview = await fetchBillingOverview();
    const plan = overview.availablePlans?.find(candidate => candidate.code?.toLowerCase() === requestedPlan);
    if (!plan) return `Plan "${requestedPlan}" was not found or is not available.`;
    if (addedPlanRef.current === requestedPlan) return null;
    await addCheckoutCartItem({ planCode: plan.code || requestedPlan, billingInterval: 'monthly', quantity: 1 });
    addedPlanRef.current = requestedPlan;
    return null;
  }, []);

  const refresh = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    setLoadErrors({});
    try {
      const requestedPlan = String(planCode || '')
        .trim()
        .toLowerCase();
      const planError = requestedPlan ? await addRequestedPlan(requestedPlan).catch(describeError) : null;
      const loaded = await loadCheckoutData();
      const errors = planError ? { ...loaded.errors, plan: planError } : loaded.errors;

      setLoadErrors(errors);
      setData(loaded.data);
      setError(errors.plan || errors.cart || errors.quote || null);
    } catch (err) {
      setError(describeError(err));
    } finally {
      setIsLoading(false);
    }
  }, [addRequestedPlan, planCode]);

  React.useEffect(() => {
    void refresh();
  }, [refresh]);

  const whileSaving = React.useCallback(async <T>(action: () => Promise<T>): Promise<T> => {
    setIsSaving(true);
    try {
      return await action();
    } finally {
      setIsSaving(false);
    }
  }, []);

  const saveProfile = React.useCallback(
    (payload: BillingProfilePayload, id?: EntityId) =>
      whileSaving(async () => {
        const profile = await saveBillingProfile(payload, id);
        const billingProfiles = await fetchBillingProfiles();
        setData(current => ({ ...current, billingProfiles }));
        return profile;
      }),
    [whileSaving],
  );

  const deleteProfile = React.useCallback(
    (id: EntityId) =>
      whileSaving(async () => {
        await deleteBillingProfile(id);
        setData(current => ({
          ...current,
          billingProfiles: current.billingProfiles.filter(profile => profile.id !== id),
        }));
      }),
    [whileSaving],
  );

  const setDefaultProfile = React.useCallback(
    (id: EntityId) =>
      whileSaving(async () => {
        await setDefaultBillingProfile(id);
        setData(current => ({
          ...current,
          billingProfiles: current.billingProfiles.map(profile => ({ ...profile, isDefault: profile.id === id })),
        }));
      }),
    [whileSaving],
  );

  const removeItem = React.useCallback(
    (itemId: EntityId) =>
      whileSaving(async () => {
        const cart = await deleteCheckoutCartItem(itemId);
        const quote = await fetchCheckoutQuote().catch(() => null);
        setData(current => ({ ...current, cart, quote }));
      }),
    [whileSaving],
  );

  const createOrder = React.useCallback(
    (payload: CreateOrderPayload) => whileSaving(() => createCheckoutOrder(payload)),
    [whileSaving],
  );

  return {
    ...data,
    isLoading,
    isSaving,
    error,
    loadErrors,
    refresh,
    saveProfile,
    deleteProfile,
    setDefaultProfile,
    removeItem,
    createOrder,
  };
}
