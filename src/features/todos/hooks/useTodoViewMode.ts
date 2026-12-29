import React from 'react';

export type ViewMode = 'board' | 'list';
const STORAGE_KEY = 'taskrite.todos.view';

export function useTodoViewMode() {
  const [viewMode, setViewMode] = React.useState<ViewMode>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) === 'list' ? 'list' : 'board';
    } catch {
      return 'board';
    }
  });
  React.useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, viewMode);
    } catch {
      /* Storage may be disabled. */
    }
  }, [viewMode]);
  return [viewMode, setViewMode] as const;
}
