import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthContext';

/** One active dialog at a time: search never covers an in-progress creation form. */
export const isAnyDialogOpen = () => !!document.querySelector('[role="dialog"][aria-modal="true"]');

/** Opens and closes the palette: Ctrl/Cmd+K, the header's search button (`open-global-search`) and focus. */
export function useSearchDialog({
  enabled,
  scopeKey,
  authorizationStatus,
}: {
  enabled: boolean;
  scopeKey: string;
  authorizationStatus: string;
}) {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [choosingProject, setChoosingProject] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useLayoutEffect(() => {
    setChoosingProject(false);
    if (!user) setIsOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- resets only on scope/authorization change; user is read, not a trigger
  }, [scopeKey, authorizationStatus]);

  const open = useCallback(() => {
    if (!enabled) return;
    if (!isOpen && isAnyDialogOpen()) return;
    setIsOpen(true);
    inputRef.current?.focus();
  }, [enabled, isOpen]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!event.defaultPrevented && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        open();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('open-global-search', open);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('open-global-search', open);
    };
  }, [open]);

  useEffect(() => {
    if (isOpen && !choosingProject) inputRef.current?.focus();
  }, [isOpen, choosingProject]);

  return { isOpen, close: () => setIsOpen(false), choosingProject, setChoosingProject, inputRef };
}
