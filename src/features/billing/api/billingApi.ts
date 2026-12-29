import { ensureApiSuccess } from '@/lib/api/apiErrors';
import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import type { BillingOverview, ChangePlanResult } from '../types';

export async function fetchBillingOverview(): Promise<BillingOverview> {
  const response = await authFetch(API_URLS.billingCurrent);
  await ensureApiSuccess(response, 'billing.manage');
  return response.json();
}

// Shared application capabilities deliberately exclude private financial details.
export async function fetchAccountEntitlements(): Promise<BillingOverview> {
  const response = await authFetch(API_URLS.accountEntitlementsCurrent);
  await ensureApiSuccess(response, 'billing.manage');
  return response.json();
}

export async function changeBillingPlan(planCode: 'free' | 'premium'): Promise<ChangePlanResult> {
  const currentUrl = typeof window !== 'undefined' ? window.location.href : undefined;
  const response = await authFetch(API_URLS.billingChangePlan, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ planCode, returnUrl: currentUrl, cancelUrl: currentUrl }),
  });
  await ensureApiSuccess(response, 'billing.manage');
  return response.json();
}
