import { useCallback, useEffect, useRef, useState } from 'react';

/** The composer's "+" menu. It closes when another conversation opens. */
export function useAttachMenu(conversationId: number | null) {
  const [open, setOpen] = useState(false);
  /** Gets the focus back when the menu closes. */
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const close = useCallback(() => setOpen(false), []);
  const toggle = useCallback(() => setOpen(current => !current), []);
  useEffect(() => close(), [close, conversationId]);
  return { open, triggerRef, close, toggle };
}

export type AttachMenu = ReturnType<typeof useAttachMenu>;
