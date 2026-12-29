import React from 'react';
import { changeBillingPlan, fetchBillingOverview, fetchAccountEntitlements } from '../api/billingApi';
import type { BillingFeature, BillingOverview, BillingUsage } from '../types';
import { useProduct } from '@/context/ProductContext';
import { isSaaSDeployment } from '@/config/deployment';
import { getApiErrorMessage } from '@/lib/api/apiErrors';

export function findBillingUsage(overview: BillingOverview | null, metricKey: string): BillingUsage | null {
  return overview?.usage?.find(item => item.metricKey?.toLowerCase() === metricKey.toLowerCase()) ?? null;
}

export function findBillingFeature(overview: BillingOverview | null, featureKey: string): BillingFeature | null {
  return overview?.features?.find(item => item.featureKey?.toLowerCase() === featureKey.toLowerCase()) ?? null;
}

export function isUsageAtLimit(usage: BillingUsage | null): boolean {
  return (
    usage?.isUnlimited !== true && typeof usage?.limitValue === 'number' && (usage.usedValue ?? 0) >= usage.limitValue
  );
}

export function useBillingOverview({ entitlementsOnly = false }: { entitlementsOnly?: boolean } = {}) {
  const {
    currentAccountId,
    currentProductId,
    canManageBilling,
    accountsLoading,
    isLoading: productsLoading,
  } = useProduct();
  const canRead = entitlementsOnly || canManageBilling === true;
  const checking = productsLoading || (!entitlementsOnly && accountsLoading);
  const generation = React.useRef(0);
  const planGeneration = React.useRef(0);
  const [overview, setOverview] = React.useState<BillingOverview | null>(null);
  const [overviewMode, setOverviewMode] = React.useState<boolean | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [accessDenied, setAccessDenied] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [isChangingPlan, setIsChangingPlan] = React.useState(false);

  const refresh = React.useCallback(async () => {
    const request = ++generation.current;
    setIsLoading(true);
    setAccessDenied(false);
    setError(null);
    if (checking) {
      setOverview(null);
      return;
    }
    if (!canRead || (isSaaSDeployment && !currentAccountId)) {
      setOverview(null);
      setIsLoading(false);
      return;
    }
    try {
      const result = await (entitlementsOnly ? fetchAccountEntitlements() : fetchBillingOverview());
      if (request === generation.current) {
        setOverviewMode(entitlementsOnly);
        setOverview(result);
      }
    } catch (err) {
      if (request === generation.current) {
        const status = err && typeof err === 'object' && 'status' in err ? err.status : undefined;
        if (status === 401 || status === 403) {
          setOverview(null);
          setAccessDenied(true);
        }
        setError(getApiErrorMessage(err, { operation: 'billing.manage' }));
      }
    } finally {
      if (request === generation.current) setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refresh identity changes per workspace so the load effect re-runs
  }, [currentAccountId, currentProductId, checking, entitlementsOnly, canRead]);

  React.useEffect(() => {
    setOverview(null);
    setIsChangingPlan(false);
    void refresh();
    return () => {
      // eslint-disable-next-line react-hooks/exhaustive-deps -- request counter / live collection, not a DOM ref: cleanup must act on the current value
      generation.current++;
      // eslint-disable-next-line react-hooks/exhaustive-deps -- request counter / live collection, not a DOM ref: cleanup must act on the current value
      planGeneration.current++;
    };
  }, [refresh]);

  const changePlan = React.useCallback(
    async (planCode: 'free' | 'premium') => {
      if (entitlementsOnly || canManageBilling !== true)
        throw new Error('Only the workspace owner can manage billing.');
      const request = generation.current;
      const planRequest = ++planGeneration.current;
      setIsChangingPlan(true);
      setError(null);
      try {
        const result = await changeBillingPlan(planCode);
        if (result.overview && request === generation.current && planRequest === planGeneration.current) {
          setOverviewMode(false);
          setOverview(result.overview);
        }
        return result;
      } catch (err) {
        if (planRequest === planGeneration.current) setError(getApiErrorMessage(err, { operation: 'billing.manage' }));
        throw err;
      } finally {
        if (planRequest === planGeneration.current) setIsChangingPlan(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- new identity per account drops plan changes started in another account
    [entitlementsOnly, canManageBilling, currentAccountId],
  );

  const scopedOverview =
    !canRead || overviewMode !== entitlementsOnly || (isSaaSDeployment && overview?.accountId !== currentAccountId)
      ? null
      : overview;
  return { overview: scopedOverview, isLoading, error, accessDenied, refresh, changePlan, isChangingPlan };
}
