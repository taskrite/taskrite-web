import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  DEFAULT_BACKLOG_FILTERS,
  backlogQueryKey,
  clearBacklogFilterQuery,
  readBacklogQuery,
  updateBacklogQuery,
  type BacklogQueryState,
} from '../utils/backlogNavigationState';

/** Tab, selected section and filter bar. The URL is the shareable copy; local state answers typing immediately. */
export function useBacklogViewState() {
  const navigate = useNavigate();
  const location = useLocation();
  const [view, setView] = React.useState<BacklogQueryState>(() => readBacklogQuery(location.search));

  React.useEffect(() => {
    setView(readBacklogQuery(location.search));
  }, [location.search]);

  const replaceSearch = (search: string) => navigate({ pathname: location.pathname, search }, { replace: true });

  /** Changes the section on screen without recording it in the URL. */
  const showSection = React.useCallback(
    (sectionId: string) => setView(current => ({ ...current, section: sectionId })),
    [],
  );

  const changeView = <Field extends keyof BacklogQueryState>(field: Field, value: BacklogQueryState[Field]) => {
    setView(current => ({ ...current, [field]: value }));
    replaceSearch(updateBacklogQuery(location.search, backlogQueryKey(field), value));
  };

  const clearFilters = () => {
    setView(current => ({ ...current, ...DEFAULT_BACKLOG_FILTERS }));
    // One navigation: each separate update would start from the same stale search string.
    replaceSearch(clearBacklogFilterQuery(location.search));
  };

  return { view, changeView, clearFilters, showSection };
}

export type ChangeBacklogView = ReturnType<typeof useBacklogViewState>['changeView'];
