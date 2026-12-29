import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useProduct } from '@/context/ProductContext';
import { useLatestRequest, type useWorkspaceAsyncScope } from '@/hooks/useAsyncScope';
import { searchRecords } from '../api/searchRecords';
import type { PaletteCommand } from '../utils/commands';
import {
  activePaletteItem,
  EMPTY_PALETTE,
  isRecordQuery,
  paletteItems,
  withRecords,
  type PaletteState,
  type ResultFilter,
} from '../utils/paletteState';

const TYPING_PAUSE_MS = 250;

/** What the user typed, the commands and records that match it, and which row is highlighted. */
export function usePaletteSearch({
  active,
  ready,
  scope,
  authorizationStatus,
  commands,
}: {
  /** The search field is on screen. */
  active: boolean;
  /** Records may be searched. */
  ready: boolean;
  scope: ReturnType<typeof useWorkspaceAsyncScope>;
  authorizationStatus: string;
  commands: PaletteCommand[];
}) {
  const { currentProductId } = useProduct();
  const { locale } = useI18n();
  const requests = useLatestRequest(scope);
  const [state, setState] = useState<PaletteState>(EMPTY_PALETTE);
  const [attempt, setAttempt] = useState(0);
  const { query, results, filter, selectedIndex } = state;
  const items = useMemo(() => paletteItems({ query, results, filter }, commands), [query, results, filter, commands]);

  // Before paint: records found for another account or project must never be visible in this one.
  useLayoutEffect(() => setState(EMPTY_PALETTE), [scope.key, authorizationStatus]);

  useEffect(() => {
    if (!active || !ready || !isRecordQuery(query) || !currentProductId) return;
    const request = requests.begin();
    setState(current => ({ ...current, loading: true, failureCount: 0 }));
    const debounce = window.setTimeout(async () => {
      const found = await searchRecords({ productId: currentProductId, query, locale, signal: request.signal });
      if (request.isCurrent()) setState(current => withRecords(current, found, commands));
    }, TYPING_PAUSE_MS);
    return () => {
      window.clearTimeout(debounce);
      requests.cancel();
    };
  }, [active, ready, query, currentProductId, locale, attempt, requests, commands]);

  const select = (index: number) => setState(current => ({ ...current, selectedIndex: index }));

  return {
    state,
    items,
    activeItem: activePaletteItem(items, selectedIndex),
    changeQuery: (value: string) => {
      requests.cancel();
      setState({ ...EMPTY_PALETTE, query: value, loading: ready && isRecordQuery(value) });
    },
    changeFilter: (value: ResultFilter) => setState(current => ({ ...current, filter: value, selectedIndex: 0 })),
    select,
    /** Moves the highlight; it wraps around at both ends. */
    moveSelection: (step: 1 | -1) =>
      setState(current => ({
        ...current,
        selectedIndex: (current.selectedIndex + step + items.length) % items.length,
      })),
    retry: () => setAttempt(value => value + 1),
    /** Drops an open request but keeps the query, so that the palette reopens where the user left it. */
    stop: () => {
      requests.cancel();
      setState(current => ({ ...current, loading: false }));
    },
  };
}

export type PaletteSearch = ReturnType<typeof usePaletteSearch>;
