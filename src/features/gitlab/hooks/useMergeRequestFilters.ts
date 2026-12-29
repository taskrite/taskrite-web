import React from 'react';
import { useLocation } from 'react-router-dom';
import type { MergeRequestQueueCriteria } from '../utils/mergeRequestQueue';
import type { MergeRequestFilter, SortMode, ViewPreset } from '../types';

const STATE_FILTERS: readonly string[] = ['opened', 'merged', 'closed', 'all'] satisfies MergeRequestFilter[];
const VIEW_PRESETS: readonly string[] = ['all-open', 'failed-pipelines', 'recently-merged'] satisfies ViewPreset[];

function readInitialFilters(search: string) {
  const params = new URLSearchParams(search);
  const state = params.get('state') || '';
  const sort = params.get('sort');
  const view = params.get('view') || '';
  return {
    state: STATE_FILTERS.includes(state) ? (state as MergeRequestFilter) : 'opened',
    sortMode: sort === 'updated-asc' || sort === 'title-asc' ? sort : 'updated-desc',
    viewPreset: VIEW_PRESETS.includes(view) ? (view as ViewPreset) : 'all-open',
    configId: Number(params.get('repo')) || 0,
    searchQuery: params.get('q') || '',
    author: params.get('author') || 'all',
  } as const;
}

/** Filters, sorting and page of the merge request list. The first values come from the URL. */
export function useMergeRequestFilters() {
  const location = useLocation();
  const [initial] = React.useState(() => readInitialFilters(location.search));
  const [state, setState] = React.useState<MergeRequestFilter>(initial.state);
  const [sortMode, setSortMode] = React.useState<SortMode>(initial.sortMode);
  const [viewPreset, setViewPreset] = React.useState<ViewPreset>(initial.viewPreset);
  const [configId, setConfigId] = React.useState<number>(initial.configId);
  const [searchQuery, setSearchQuery] = React.useState(initial.searchQuery);
  const [author, setAuthor] = React.useState(initial.author);
  const [page, setPage] = React.useState(1);

  React.useEffect(() => {
    setPage(1);
  }, [state, searchQuery, author, configId, sortMode]);

  /** Query string that restores the current filters; defaults are left out. */
  const queueSearch = React.useMemo(() => {
    const params = new URLSearchParams();
    if (searchQuery) params.set('q', searchQuery);
    if (state !== 'opened') params.set('state', state);
    if (configId) params.set('repo', String(configId));
    if (sortMode !== 'updated-desc') params.set('sort', sortMode);
    if (author !== 'all') params.set('author', author);
    if (viewPreset !== 'all-open') params.set('view', viewPreset);
    return params.size ? `?${params}` : '';
  }, [searchQuery, state, configId, sortMode, author, viewPreset]);

  const applyPreset = (preset: ViewPreset) => {
    setViewPreset(preset);
    setPage(1);
    setSearchQuery('');
    setAuthor('all');
    setConfigId(0);
    setSortMode('updated-desc');
    setState(preset === 'recently-merged' ? 'merged' : 'opened');
  };

  const criteria = React.useMemo<MergeRequestQueueCriteria>(
    () => ({ state, sortMode, configId, searchQuery, author }),
    [state, sortMode, configId, searchQuery, author],
  );

  return {
    criteria,
    viewPreset,
    page,
    queueSearch,
    applyPreset,
    setState,
    setSortMode,
    setViewPreset,
    setConfigId,
    setSearchQuery,
    setAuthor,
    setPage,
  };
}

export type MergeRequestFilters = ReturnType<typeof useMergeRequestFilters>;
