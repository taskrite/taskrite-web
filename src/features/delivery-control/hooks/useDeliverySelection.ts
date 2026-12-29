import React from 'react';
import type { DeliveryData, DeliveryItem } from '../api/deliveryControlApi';
import { isSameItem } from '../utils/workItem';

export const INSPECTOR_ID = 'delivery-insights';

/** The item shown in the inspector. It follows the item across reloads and starts on the first one. */
export function useDeliverySelection({
  data,
  loading,
  mobile,
  scopeKey,
  page,
  setPage,
}: {
  data: DeliveryData | null;
  loading: boolean;
  mobile: boolean;
  scopeKey: string;
  page: number;
  setPage: (page: number) => void;
}) {
  const [selectedItem, setSelectedItem] = React.useState<DeliveryItem | null>(null);
  /** The selected item left the list; nothing is selected in its place until the user chooses. */
  const [selectionLost, setSelectionLost] = React.useState(false);
  const [dialogOpen, setDialogOpen] = React.useState(false);

  React.useLayoutEffect(() => {
    setSelectedItem(null);
    setDialogOpen(false);
    setSelectionLost(false);
  }, [scopeKey]);

  const items = React.useMemo(() => data?.items.items ?? [], [data?.items.items]);
  const visibleItem = (selectedItem && items.find(item => isSameItem(item, selectedItem))) || null;

  React.useEffect(() => {
    if (loading) return;
    if (!data) {
      setSelectedItem(null);
      setDialogOpen(false);
      return;
    }
    if (data.items.totalPages > 0 && page > data.items.totalPages) {
      setPage(data.items.totalPages);
      return;
    }
    if (selectedItem && !visibleItem) {
      setSelectionLost(true);
      setDialogOpen(false);
      setSelectedItem(null);
      return;
    }
    const next = visibleItem ?? (selectionLost ? null : (items[0] ?? null));
    if (next !== selectedItem) setSelectedItem(next);
  }, [data, items, loading, page, selectedItem, selectionLost, setPage, visibleItem]);

  const select = (item: DeliveryItem) => {
    setSelectedItem(item);
    setSelectionLost(false);
  };

  /** Selects the item and takes the user to the inspector. */
  const inspect = (item: DeliveryItem) => {
    select(item);
    if (mobile) {
      setDialogOpen(true);
      return;
    }
    window.requestAnimationFrame(() => {
      const panel = document.getElementById(INSPECTOR_ID);
      panel?.scrollIntoView?.({ block: 'nearest' });
      panel?.focus();
    });
  };

  return {
    items,
    selectedItem: visibleItem,
    selectionLost,
    select,
    inspect,
    dialogOpen,
    closeDialog: () => setDialogOpen(false),
  };
}
