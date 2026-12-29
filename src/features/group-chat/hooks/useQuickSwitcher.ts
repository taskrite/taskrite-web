import { useEffect, useState } from 'react';

/** The chat switcher. Ctrl K inside chat opens it instead of the app-wide search. */
export function useQuickSwitcher() {
  const [open, setOpen] = useState(false);
  const [initialQuery, setInitialQuery] = useState('');

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return;
      event.preventDefault();
      setInitialQuery('');
      setOpen(current => !current);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  return {
    open,
    initialQuery,
    show: (query: string) => {
      setInitialQuery(query);
      setOpen(true);
    },
    close: () => setOpen(false),
  };
}
