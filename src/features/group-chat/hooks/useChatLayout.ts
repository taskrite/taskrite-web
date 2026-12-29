import { useEffect, useState } from 'react';

/** From this width on, the details panel has its own column instead of a drawer. */
const WIDE_PANEL_PX = 1536;

const isWide = () => typeof window !== 'undefined' && window.innerWidth >= WIDE_PANEL_PX;

export function useWideDetailsPanel(): boolean {
  const [wide, setWide] = useState(isWide);
  useEffect(() => {
    const sync = () => setWide(isWide());
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, []);
  return wide;
}

/** Below 1280px the list folds to an icon rail while a conversation is open; `expanded` shows it over the conversation. */
export function useConversationRail(selectedGroupId: number | null) {
  const [expanded, setExpanded] = useState(false);
  useEffect(() => setExpanded(false), [selectedGroupId]);
  useEffect(() => {
    if (!expanded) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExpanded(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [expanded]);
  return { expanded, expand: () => setExpanded(true), collapse: () => setExpanded(false) };
}
