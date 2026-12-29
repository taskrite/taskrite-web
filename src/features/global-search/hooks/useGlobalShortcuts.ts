import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { isEditableTarget, resolveShortcut, SEQUENCE_TIMEOUT_MS, type NavigationTarget } from '../utils/commands';
import { isAnyDialogOpen } from './useSearchDialog';

/** Linear-style shortcuts outside text fields and dialogs: "g" + letter navigates, "c" creates a task, "?" lists them. */
export function useGlobalShortcuts({
  enabled,
  searchOpen,
  navigationTargets,
  createTaskHref,
}: {
  enabled: boolean;
  searchOpen: boolean;
  navigationTargets: NavigationTarget[];
  /** Missing when the user may not create tasks; "c" then does nothing. */
  createTaskHref: string | undefined;
}) {
  const navigate = useNavigate();
  const [listOpen, setListOpen] = useState(false);
  /** When "g" was pressed, while its second key is awaited. */
  const awaitingGo = useRef<number | null>(null);
  const allowedPaths = useMemo(() => new Set(navigationTargets.map(target => target.path)), [navigationTargets]);

  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      const waiting = awaitingGo.current !== null && Date.now() - awaitingGo.current <= SEQUENCE_TIMEOUT_MS;
      const action = resolveShortcut(
        {
          key: event.key,
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
          altKey: event.altKey,
          repeat: event.repeat,
          editable: isEditableTarget(event.target),
          dialogOpen: searchOpen || listOpen || isAnyDialogOpen(),
        },
        waiting,
        allowedPaths,
      );
      awaitingGo.current = action?.type === 'pending' ? Date.now() : null;
      if (!action || action.type === 'pending') return;
      if (action.type === 'help') {
        event.preventDefault();
        setListOpen(true);
        return;
      }
      const path = action.type === 'navigate' ? action.path : createTaskHref;
      if (!path) return;
      event.preventDefault();
      navigate(path);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled, searchOpen, listOpen, allowedPaths, createTaskHref, navigate]);

  return { listOpen, closeList: () => setListOpen(false) };
}
