import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { fetchAllSprintsForProduct, type SprintItem } from '@/features/task-management';
import { useLatestRequest, type useWorkspaceAsyncScope } from '@/hooks/useAsyncScope';
import { getApiErrorMessage, resolveApiError } from '@/lib/api/apiErrors';
import { readProductColumns, requestProductColumns } from '../api/productColumnsApi';
import type { ProductColumn } from '../types';

const READ_TIMEOUT_MS = 30_000;

export type LoadBacklogSprints = (silent?: boolean) => Promise<void>;

/** Sprints and board columns of the product. `loadSprints(true)` refreshes without the full page loading state. */
export function useBacklogSprints({
  productId,
  scope,
  onAccessDenied,
}: {
  productId: number | null;
  scope: ReturnType<typeof useWorkspaceAsyncScope>;
  /** Must be stable: it is part of the identity of `loadSprints`. */
  onAccessDenied: () => void;
}) {
  const { locale } = useI18n();
  const requests = useLatestRequest(scope);
  const [sprints, setSprints] = React.useState<SprintItem[]>([]);
  const [columns, setColumns] = React.useState<ProductColumn[]>([]);
  const [loadedProductId, setLoadedProductId] = React.useState<number | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadSprints: LoadBacklogSprints = React.useCallback(
    async (silent = false) => {
      const ownsScope = scope.capture();
      if (!ownsScope()) return;
      if (!scope.enabled || !productId) {
        setSprints([]);
        setColumns([]);
        setLoading(false);
        return;
      }

      const request = requests.begin();
      const deadline = window.setTimeout(() => {
        if (!request.isCurrent()) return;
        setError(getApiErrorMessage(new DOMException('', 'TimeoutError'), { locale, operation: 'sprint.manage' }));
        setLoading(false);
        requests.cancel();
      }, READ_TIMEOUT_MS);
      const clearDeadline = () => window.clearTimeout(deadline);
      request.signal.addEventListener('abort', clearDeadline, { once: true });
      try {
        if (!silent) setLoading(true);
        setError(null);
        const [nextSprints, columnsResponse] = await Promise.all([
          fetchAllSprintsForProduct(productId, { signal: request.signal }),
          requestProductColumns(productId, request.signal),
        ]);
        const nextColumns = await readProductColumns(columnsResponse, locale);
        if (!request.isCurrent()) return;
        setSprints(nextSprints);
        setLoadedProductId(productId);
        setColumns(nextColumns);
      } catch (err) {
        if (!request.isCurrent()) return;
        const failure = resolveApiError(err, { locale, operation: 'sprint.manage' });
        if (failure.status === 401 || failure.status === 403) {
          setSprints([]);
          setColumns([]);
          setLoadedProductId(null);
          onAccessDenied();
        }
        setError(failure.message);
        setLoading(false);
        requests.cancel();
      } finally {
        clearDeadline();
        request.signal.removeEventListener('abort', clearDeadline);
        if (request.isCurrent()) setLoading(false);
      }
    },
    [locale, onAccessDenied, productId, requests, scope],
  );

  React.useEffect(() => {
    void loadSprints();
  }, [loadSprints]);

  /** Until the sprints of this product are loaded, a section id from the URL cannot be judged unknown. */
  const ready = productId == null || loadedProductId === productId;
  return { sprints, columns, loading: loading || (!ready && !error), error, ready, loadSprints };
}
