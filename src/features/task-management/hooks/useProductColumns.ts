import { useCallback, useEffect, useRef, useState } from 'react';
import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import type { ProductColumn } from '../types';

export type ColumnLoadState = 'loading' | 'retrying' | 'ready' | 'network' | 'server' | 'unauthorized' | 'forbidden';
export function useProductColumns(productId: number | null | undefined) {
  const [snapshot, setSnapshot] = useState<{
    productId: typeof productId;
    columns: ProductColumn[];
    state: ColumnLoadState;
  }>({ productId, columns: [], state: 'loading' });
  const generation = useRef(0);
  const pending = useRef<number | null>(null);
  const scope = useRef(productId);
  scope.current = productId;
  const load = useCallback(
    async (retry = false) => {
      if (!productId || pending.current === productId) return;
      const token = ++generation.current;
      pending.current = productId;
      setSnapshot({ productId, columns: [], state: retry ? 'retrying' : 'loading' });
      const current = () => generation.current === token && scope.current === productId;
      try {
        const url = new URL(API_URLS.productColumns);
        url.searchParams.set('productId', String(productId));
        const response = await authFetch(url.toString());
        if (!response.ok) {
          if (current())
            setSnapshot({
              productId,
              columns: [],
              state: response.status === 401 ? 'unauthorized' : response.status === 403 ? 'forbidden' : 'server',
            });
          return;
        }
        const data = await response.json();
        if (!Array.isArray(data)) throw new Error('Invalid column response');
        const icons: Record<string, string> = {
          todo: '📝',
          'in-progress': '⚙️',
          review: '👀',
          'ready-to-deploy': '✅',
          production: '🚀',
        };
        const columns: ProductColumn[] = data.map(col => {
          const columnName = col.ColumnName ?? col.columnName;
          const icon = col.Icon ?? col.icon;
          return {
            id: col.Id ?? col.id,
            productId: col.ProductId ?? col.productId,
            columnName,
            columnLabel: col.ColumnLabel ?? col.columnLabel,
            columnOrder: col.ColumnOrder ?? col.columnOrder,
            icon: !icon || icon === '?' || icon === '??' ? icons[columnName] || '📌' : icon,
            color: col.Color ?? col.color,
            status: col.Status ?? col.status ?? 'todo',
            isDefault: col.IsDefault ?? col.isDefault,
            wipLimit: col.WipLimit ?? col.wipLimit ?? null,
          };
        });
        if (current())
          setSnapshot({ productId, columns: columns.sort((a, b) => a.columnOrder - b.columnOrder), state: 'ready' });
      } catch {
        if (current()) setSnapshot({ productId, columns: [], state: 'network' });
      } finally {
        if (current()) pending.current = null;
      }
    },
    [productId],
  );
  useEffect(() => {
    pending.current = null;
    void load();
    return () => {
      // eslint-disable-next-line react-hooks/exhaustive-deps -- request counter / live collection, not a DOM ref: cleanup must act on the current value
      ++generation.current;
      pending.current = null;
    };
  }, [load]);
  const setColumns = useCallback(
    (value: React.SetStateAction<ProductColumn[]>) => {
      setSnapshot(previous =>
        previous.productId !== productId
          ? previous
          : { ...previous, columns: typeof value === 'function' ? value(previous.columns) : value },
      );
    },
    [productId],
  );
  return {
    columns: snapshot.productId === productId ? snapshot.columns : [],
    setColumns,
    columnLoadState: snapshot.productId === productId ? snapshot.state : ('loading' as ColumnLoadState),
    retryColumns: useCallback(() => {
      void load(true);
    }, [load]),
  };
}
