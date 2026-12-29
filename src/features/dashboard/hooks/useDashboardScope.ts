import React from 'react';
import { getSessionScopeVersion } from '@/lib/auth/sessionScope';
import type { DashboardPeriod } from '../types';

type UseDashboardScopeOptions = {
  userId: number | undefined;
  accountId: number | null | undefined;
  productId: number | null;
};

/** Whose dashboard is shown and the selected department and period. Every answer is only valid for one scope. */
export function useDashboardScope({ userId, accountId, productId }: UseDashboardScopeOptions) {
  const [departmentId, setDepartmentId] = React.useState<number | null>(null);
  const [period, setPeriod] = React.useState<DashboardPeriod>('week');
  const [sessionEpoch, setSessionEpoch] = React.useState(getSessionScopeVersion);
  const identityScope = `${userId ?? ''}:${accountId ?? ''}:${productId ?? ''}:${sessionEpoch}`;
  const scope = `${identityScope}:${departmentId ?? 'all'}:${period}`;
  const scopeRef = React.useRef(scope);
  scopeRef.current = scope;

  React.useEffect(() => {
    setDepartmentId(null);
  }, [identityScope]);

  const isCurrentScope = React.useCallback((candidate: string) => scopeRef.current === candidate, []);
  const startNewSession = React.useCallback(() => setSessionEpoch(getSessionScopeVersion()), []);

  return {
    productId,
    departmentId,
    setDepartmentId,
    period,
    setPeriod,
    identityScope,
    scope,
    isCurrentScope,
    startNewSession,
  };
}

export type DashboardScope = ReturnType<typeof useDashboardScope>;
