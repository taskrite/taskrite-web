import React from 'react';

/** Which widget has its settings menu open. A click outside of a `data-dashboard-widget-menu` or Escape closes it. */
export function useWidgetMenu() {
  const [openKey, setOpenKey] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!openKey) return;
    const dismiss = (event: PointerEvent) => {
      if (!(event.target as Element).closest?.('[data-dashboard-widget-menu]')) setOpenKey(null);
    };
    const dismissOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenKey(null);
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', dismissOnEscape);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', dismissOnEscape);
    };
  }, [openKey]);

  const close = React.useCallback(() => setOpenKey(null), []);
  const toggle = (widgetKey: string) => setOpenKey(openKey === widgetKey ? null : widgetKey);
  return { openKey, toggle, close };
}
