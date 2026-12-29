import { useEffect, useState } from 'react';

/** The overflow menu in the conversation's title bar. It closes when another conversation opens. */
export function useHeaderMenu(conversationId: number | null) {
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [conversationId]);
  return { open, toggle: () => setOpen(current => !current), close: () => setOpen(false) };
}
