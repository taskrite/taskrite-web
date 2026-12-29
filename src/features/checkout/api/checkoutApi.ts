import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import { ensureApiSuccess } from '@/lib/api/apiErrors';
import type {
  BillingProfile,
  BillingProfilePayload,
  CheckoutCart,
  CheckoutOrder,
  CheckoutQuote,
  CreateOrderPayload,
  EntityId,
  PaymentProvider,
} from '../types';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await authFetch(url, init);
  await ensureApiSuccess(response, 'billing.manage');
  if (response.status === 204) return undefined as T;
  return response.json();
}

export function fetchCheckoutCart() {
  return requestJson<CheckoutCart>(API_URLS.checkoutCart);
}

export function addCheckoutCartItem(payload: { planCode: string; billingInterval?: string; quantity?: number }) {
  return requestJson<CheckoutCart>(API_URLS.checkoutCartItems, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function deleteCheckoutCartItem(itemId: EntityId) {
  return requestJson<CheckoutCart>(API_URLS.checkoutCartItem(itemId), { method: 'DELETE' });
}

export function fetchCheckoutQuote() {
  return requestJson<CheckoutQuote>(API_URLS.checkoutQuote, { method: 'POST' });
}

export function fetchBillingProfiles() {
  return requestJson<BillingProfile[]>(API_URLS.billingProfiles);
}

export function saveBillingProfile(payload: BillingProfilePayload, id?: EntityId) {
  return requestJson<BillingProfile>(id == null ? API_URLS.billingProfiles : API_URLS.billingProfile(id), {
    method: id == null ? 'POST' : 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function deleteBillingProfile(id: EntityId) {
  return requestJson<void>(API_URLS.billingProfile(id), { method: 'DELETE' });
}

export function setDefaultBillingProfile(id: EntityId) {
  return requestJson<BillingProfile>(API_URLS.billingProfileDefault(id), { method: 'PUT' });
}

export function fetchPaymentProviders() {
  return requestJson<PaymentProvider[]>(API_URLS.billingPaymentProviders);
}

export function createCheckoutOrder(payload: CreateOrderPayload) {
  return requestJson<CheckoutOrder>(API_URLS.checkoutOrders, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': payload.idempotencyKey },
    body: JSON.stringify(payload),
  });
}
