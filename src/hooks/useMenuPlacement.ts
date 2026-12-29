import React from 'react';

/**
 * Decides whether an anchored menu should open above its trigger: when the space below the trigger in the
 * viewport is smaller than the menu and there is more room above. Measured each time the menu opens.
 * `openKey` is false/null while closed; any other value (true, or the id of the row whose menu is open) is open,
 * and a change of value re-measures for the new trigger.
 */
export function useOpensUpward(
  openKey: boolean | string | number | null | undefined,
  triggerRef: React.RefObject<HTMLElement | null>,
  menuHeight: number,
): boolean {
  const [upward, setUpward] = React.useState(false);
  const open = openKey !== false && openKey !== null && openKey !== undefined;
  React.useLayoutEffect(() => {
    if (!open || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    setUpward(spaceBelow < menuHeight + 12 && rect.top > spaceBelow);
  }, [open, openKey, triggerRef, menuHeight]);
  return open && upward;
}
