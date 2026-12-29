import React from 'react';
import {
  fetchCurrentDashboardContext,
  fetchDashboardDataByProduct,
  invalidateDashboardDataCache,
  type DashboardContext,
  type DashboardData,
} from '@/features/dashboard';
import { getApiErrorMessage, resolveApiError } from '@/lib/api/apiErrors';
import { field } from '@/lib/api/payload';
import { SESSION_SCOPE_RESET_EVENT } from '@/lib/auth/sessionScope';
import { prepareDashboardPreferences } from '../utils/dashboardPersonalization';
import type { DashboardLayoutState, StoredLayout } from './useDashboardLayout';
import type { DashboardScope } from './useDashboardScope';

export type LoadOptions = {
  /** Keep the dashboard on screen while reading it again. */
  refresh?: boolean;
  /** The user's access may have changed: hide the dashboard until the answer is in. */
  authorization?: boolean;
  /** Also take over the stored layout during a refresh; it would replace an open draft. */
  layout?: boolean;
  /** Repeat only the failed statistics with the access that was already confirmed. */
  statsOnly?: boolean;
};

type UseDashboardDataOptions = {
  scope: DashboardScope;
  locale: string;
  layout: Pick<DashboardLayoutState, 'replace' | 'clear' | 'abandonEditing'>;
};

/** Statistics, or the reason why they can be tried again without checking the access once more. */
type StatsResult = { data: DashboardData } | { failure: { message: string }; error: unknown };

/** Reads the user's access and the statistics together. Answers of an older request or another scope are ignored. */
export function useDashboardData({
  scope: { productId, departmentId, period, identityScope, scope, isCurrentScope, startNewSession },
  locale,
  layout,
}: UseDashboardDataOptions) {
  const localeRef = React.useRef(locale);
  localeRef.current = locale;

  const [context, setContext] = React.useState<DashboardContext | null>(null);
  /** Scope for which the server confirmed the user's access; the page frame may be shown before the statistics. */
  const [contextScope, setContextScope] = React.useState('');
  const [stats, setStats] = React.useState<{ data: DashboardData; loadedAt: Date; scope: string } | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [revalidating, setRevalidating] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [statsError, setStatsError] = React.useState<string | null>(null);

  const requestSequence = React.useRef(0);
  const confirmedContext = React.useRef<{ scope: string; value: DashboardContext; applyLayout: boolean } | null>(null);
  /** Scope whose stored layout is on screen; until then even a refresh has to take it over. */
  const layoutScope = React.useRef<string | null>(null);
  const statsRetrySequence = React.useRef<number | null>(null);

  /** Nothing that was read with the previous access may stay visible or be reused. */
  const discard = React.useCallback(() => {
    confirmedContext.current = null;
    setContextScope('');
    setContext(null);
    setStats(null);
    setStatsError(null);
  }, []);

  const { replace: replaceLayout, clear: clearLayout, abandonEditing } = layout;

  const load = React.useCallback(
    async (options: LoadOptions = {}) => {
      const confirmed = options.statsOnly ? confirmedContext.current : null;
      if (options.statsOnly) {
        const alreadyRetrying = statsRetrySequence.current === requestSequence.current;
        if (confirmed?.scope !== scope || alreadyRetrying) return;
      }
      const sequence = ++requestSequence.current;
      const isCurrent = () => sequence === requestSequence.current && isCurrentScope(scope);
      if (!productId) {
        discard();
        clearLayout();
        setLoading(false);
        return;
      }

      const applyLayout = confirmed?.applyLayout ?? (!options.refresh || options.layout === true);
      if (confirmed) statsRetrySequence.current = sequence;

      const readContext = async () => {
        if (confirmed) return confirmed.value;
        const nextContext = await fetchCurrentDashboardContext(productId, departmentId);
        if (isCurrent() && nextContext.authorizationConfirmed) {
          confirmedContext.current = { scope, value: nextContext, applyLayout };
          if (!options.refresh) {
            setContext(nextContext);
            setContextScope(scope);
          }
        }
        return nextContext;
      };
      const readStats = (): Promise<StatsResult> =>
        fetchDashboardDataByProduct(productId, { departmentId, period, scopeKey: identityScope }).then(
          data => ({ data }),
          (error: unknown) => {
            const failure = resolveApiError(error, { locale: localeRef.current, operation: 'report.read' });
            if (!failure.retryable) throw error;
            return { failure, error };
          },
        );

      try {
        if (options.authorization) setRevalidating(true);
        if (confirmed) {
          setRefreshing(true);
        } else if (options.refresh) {
          setRefreshing(true);
          invalidateDashboardDataCache(productId);
        } else {
          setLoading(true);
          discard();
          abandonEditing();
          layoutScope.current = null;
        }
        setError(null);
        if (!confirmed) setStatsError(null);

        const [nextContext, result] = await Promise.all([readContext(), readStats()]);
        if (!isCurrent()) return;
        if ('failure' in result) {
          if (!nextContext.authorizationConfirmed) throw result.error;
          setContext(nextContext);
          setContextScope(scope);
          setStats(null);
          setStatsError(result.failure.message);
          return;
        }
        setStatsError(null);
        setContext(nextContext);
        setStats({ data: result.data, loadedAt: new Date(), scope });
        if (applyLayout || layoutScope.current !== scope) {
          replaceLayout(toStoredLayout(nextContext, result.data));
          layoutScope.current = scope;
        }
      } catch (err) {
        if (!isCurrent()) return;
        // A denial may arrive while context is still pending. Invalidate its callback too.
        requestSequence.current += 1;
        // A failed authorization/data refresh never leaves sensitive stale data visible.
        discard();
        setError(getApiErrorMessage(err, { locale: localeRef.current, operation: 'report.read' }));
        setLoading(false);
        setRefreshing(false);
        setRevalidating(false);
      } finally {
        if (statsRetrySequence.current === sequence) statsRetrySequence.current = null;
        if (isCurrent()) {
          setLoading(false);
          setRefreshing(false);
          setRevalidating(false);
        }
      }
    },
    [
      productId,
      departmentId,
      period,
      identityScope,
      scope,
      isCurrentScope,
      discard,
      replaceLayout,
      clearLayout,
      abandonEditing,
    ],
  );

  React.useEffect(() => {
    void load();
    return () => {
      requestSequence.current += 1;
    };
  }, [load]);

  React.useEffect(() => {
    const reset = () => {
      requestSequence.current += 1;
      if (productId) invalidateDashboardDataCache(productId);
      discard();
      startNewSession();
    };
    window.addEventListener(SESSION_SCOPE_RESET_EVENT, reset);
    return () => window.removeEventListener(SESSION_SCOPE_RESET_EVENT, reset);
  }, [productId, discard, startNewSession]);

  /** Saving the layout was refused: the user has no access to this dashboard any more. */
  const denyAccess = (message: string) => {
    discard();
    setError(message);
  };

  return {
    context,
    data: stats?.data ?? null,
    loadedAt: stats?.loadedAt ?? null,
    hasStats: stats?.scope === scope,
    hasConfirmedContext: contextScope === scope,
    loading,
    refreshing,
    revalidating,
    setRevalidating,
    error,
    statsError,
    load,
    denyAccess,
  };
}

function toStoredLayout(context: DashboardContext, data: DashboardData): StoredLayout {
  const { layout } = context;
  return {
    preferences: prepareDashboardPreferences(context, data),
    // Only an explicit zero token means no stored preference. Never infer this from coordinates.
    version: (field(layout, 'version', 'Version') ?? 1) as number,
    rowHeight: field(layout, 'rowHeight', 'RowHeight') === 48 ? 48 : 64,
    inherited: Boolean(field(layout, 'isInherited', 'IsInherited')),
  };
}
