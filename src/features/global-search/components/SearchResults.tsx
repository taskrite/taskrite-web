import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { translate } from '@/i18n';
import type { PaletteSearch } from '../hooks/usePaletteSearch';
import {
  isRecordQuery,
  offersFilters,
  searchSummary,
  type PaletteItem,
  type ResultFilter,
} from '../utils/paletteState';
import { PaletteOptions } from './PaletteOptions';
import { ROW_TONE } from './rowTone';

const FILTERS: ResultFilter[] = ['all', 'task', 'ticket', 'todo'];

/** Everything about the current query: progress, failed sources, type filters and the matching rows. */
export function SearchResults({
  listId,
  search,
  onOpen,
}: {
  listId: string;
  search: PaletteSearch;
  onOpen: (item: PaletteItem) => void;
}) {
  const { theme } = useTheme();
  const { locale } = useI18n();
  const workspace = getWorkspaceStyles(theme);
  const { state, items } = search;
  const { query, filter, loading, failureCount, selectedIndex } = state;
  const recordCount = items.filter(item => item.kind === 'result').length;
  const searchesRecords = isRecordQuery(query);

  return (
    <>
      {searchesRecords && (
        <div role="status" aria-live="polite" className={`mb-3 text-xs ${workspace.textSecondary}`}>
          {loading
            ? translate(locale, 'ui.globalSearch.searching')
            : searchSummary(recordCount, items.length - recordCount, locale.startsWith('tr'))}
        </div>
      )}
      {failureCount > 0 && (
        <div
          role="alert"
          className={`mb-3 rounded-lg border p-3 text-xs ${workspace.border} ${workspace.textSecondary}`}
        >
          <p>{translate(locale, 'ui.globalSearch.someSourcesCouldNot')}</p>
          <button type="button" onClick={search.retry} className="mt-2 font-semibold text-blue-600 dark:text-blue-300">
            {translate(locale, 'ui.globalSearch.retry')}
          </button>
        </div>
      )}
      {offersFilters(state) && (
        <div
          role="group"
          aria-label={translate(locale, 'ui.globalSearch.recordType')}
          className="mb-3 flex flex-wrap gap-1"
        >
          {FILTERS.map(type => (
            <button
              key={type}
              type="button"
              aria-pressed={filter === type}
              onClick={() => search.changeFilter(type)}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium ${filter === type ? 'bg-blue-500/10 text-blue-600 dark:text-blue-300' : `${workspace.textSecondary} ${ROW_TONE}`}`}
            >
              {translate(locale, `ui.globalSearch.${type}`)}
            </button>
          ))}
        </div>
      )}
      {searchesRecords && !loading && !items.length && !failureCount && (
        <div className="px-3 py-8">
          <p className={`text-sm font-semibold ${workspace.textPrimary}`}>
            {translate(locale, 'ui.globalSearch.noResultsFound')}
          </p>
          <p className={`mt-1 text-xs ${workspace.textSecondary}`}>
            {translate(locale, 'ui.globalSearch.tryAnotherTermUse')}
          </p>
        </div>
      )}
      {!!items.length && (
        <PaletteOptions
          id={listId}
          items={items}
          query={query}
          selectedIndex={selectedIndex}
          loading={loading}
          onOpen={onOpen}
          onHover={search.select}
        />
      )}
    </>
  );
}
