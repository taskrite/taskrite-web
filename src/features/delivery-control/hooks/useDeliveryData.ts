import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { getApiErrorMessage } from '@/lib/api/apiErrors';
import { isAbortError } from '@/lib/api/errorShape';
import { fetchDeliveryControl, type DeliveryData, type DeliveryQuery } from '../api/deliveryControlApi';
import { DELIVERY_UPDATED_EVENT } from '../components/DeliveryFollowups';
import type { DeliveryScope } from './useDeliveryScope';

/** The delivery overview for a query; it is read again when a follow-up changes. */
export function useDeliveryData(productId: number | null | undefined, query: DeliveryQuery, scope: DeliveryScope) {
  const { locale } = useI18n();
  const { key: scopeKey, requests } = scope;
  const [data, setData] = React.useState<DeliveryData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [reloadVersion, reload] = React.useReducer((version: number) => version + 1, 0);

  // Before paint: data of the previous product or permission set must never be visible in the new scope.
  React.useLayoutEffect(() => {
    setData(null);
    setLoading(Boolean(productId));
  }, [productId, scopeKey]);

  React.useEffect(() => {
    if (!productId) {
      setLoading(false);
      return;
    }
    const request = requests.begin();
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const result = await fetchDeliveryControl(productId, query, request.signal);
        if (request.isCurrent()) setData(result);
      } catch (err: unknown) {
        if (request.isCurrent() && !isAbortError(err)) {
          setData(null);
          setError(getApiErrorMessage(err, { locale, operation: 'delivery.manage' }));
        }
      } finally {
        if (request.isCurrent()) setLoading(false);
      }
    };
    void load();
    return requests.cancel;
  }, [locale, productId, query, reloadVersion, requests, scopeKey]);

  React.useEffect(() => {
    window.addEventListener(DELIVERY_UPDATED_EVENT, reload);
    return () => window.removeEventListener(DELIVERY_UPDATED_EVENT, reload);
  }, []);

  return { data, loading, error, reload };
}
