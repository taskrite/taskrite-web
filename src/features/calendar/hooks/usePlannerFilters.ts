import React from 'react';
import useDebounce from '@/hooks/useDebounce';
import { NO_FILTERS, readPlannerFilters, type PlannerFilterKey } from '../utils/plannerFilters';

const SEARCH_DELAY_MS = 300;

/** Filters of the planner, started from the URL. Typing in the search box is applied after a short pause. */
export function usePlannerFilters(searchParams: URLSearchParams) {
  const [filters, setFilters] = React.useState(() => readPlannerFilters(searchParams));
  const [searchInput, setSearchInput] = React.useState(filters.search);
  const debouncedSearch = useDebounce(searchInput, SEARCH_DELAY_MS);

  React.useEffect(() => {
    setFilters(current => (current.search === debouncedSearch ? current : { ...current, search: debouncedSearch }));
  }, [debouncedSearch]);

  const clearFilters = React.useCallback(() => {
    setSearchInput('');
    setFilters(NO_FILTERS);
  }, []);

  const clearFilter = React.useCallback((key: PlannerFilterKey) => {
    if (key === 'search') setSearchInput('');
    setFilters(current => ({ ...current, [key]: NO_FILTERS[key] }));
  }, []);

  return { filters, setFilters, searchInput, setSearchInput, clearFilters, clearFilter };
}
