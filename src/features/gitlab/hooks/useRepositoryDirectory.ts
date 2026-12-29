import React from 'react';
import type { Locale } from '@/i18n';
import { buildRepositoryRows } from '../utils/mergeRequestQueue';
import { getConfigLabel } from '../utils/workspaceHelpers';
import type { GitLabConfig, MergeRequestItem } from '../types';

export const REPOSITORIES_PAGE_SIZE = 25;

/** Search and paging of the repositories section. Kept by the page so that switching sections does not reset it. */
export function useRepositoryDirectory(configs: GitLabConfig[], mergeRequests: MergeRequestItem[], locale: Locale) {
  const [search, setSearchText] = React.useState('');
  const [page, setPage] = React.useState(1);

  const allRows = React.useMemo(() => buildRepositoryRows(configs, mergeRequests), [configs, mergeRequests]);
  const query = search.trim().toLocaleLowerCase(locale);
  const rows = allRows.filter(({ config }) =>
    `${getConfigLabel(config)} ${config.projectId}`.toLocaleLowerCase(locale).includes(query),
  );

  const setSearch = (text: string) => {
    setSearchText(text);
    setPage(1);
  };

  return { search, setSearch, page, setPage, rows };
}

export type RepositoryDirectory = ReturnType<typeof useRepositoryDirectory>;
