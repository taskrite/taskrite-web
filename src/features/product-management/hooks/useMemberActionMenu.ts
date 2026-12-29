import React from 'react';
import { useOpensUpward } from '@/hooks/useMenuPlacement';

/** Height in pixels the row menu needs; with less room below the button it opens upward. */
const MENU_HEIGHT = 150;

/** The "…" menu of the member list. Remembers its button, so a dialog opened from the menu can return focus to it. */
export function useMemberActionMenu(scopeKey: string) {
  const [openMemberId, setOpenMemberId] = React.useState<number | null>(null);
  const trigger = React.useRef<HTMLElement | null>(null);
  const opensUpward = useOpensUpward(openMemberId, trigger, MENU_HEIGHT);

  React.useLayoutEffect(() => {
    trigger.current = null;
    setOpenMemberId(null);
  }, [scopeKey]);

  return {
    openMemberId,
    opensUpward,
    toggle: (memberId: number, button: HTMLElement) => {
      trigger.current = button;
      setOpenMemberId(current => (current === memberId ? null : memberId));
    },
    close: () => setOpenMemberId(null),
    restoreFocus: () => {
      const button = trigger.current;
      trigger.current = null;
      if (!button) return;
      requestAnimationFrame(() => {
        if (button.isConnected) button.focus();
      });
    },
  };
}

export type MemberActionMenu = ReturnType<typeof useMemberActionMenu>;
