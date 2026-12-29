// Pure rules of the merge request list: which requests match the filters, their order and the derived summaries.
import { parseBusinessTimestamp } from '@/lib/format/businessTime';
import type { GitLabConfig, MergeRequestFilter, MergeRequestItem, RelatedTaskMatch, SortMode } from '../types';

const ATTENTION_ITEM_LIMIT = 8;

export type MergeRequestQueueCriteria = {
  searchQuery: string;
  state: MergeRequestFilter;
  sortMode: SortMode;
  /** 0 means every repository. */
  configId: number;
  author: string;
};

export type RepositoryRow = { config: GitLabConfig; openCount: number; latest?: MergeRequestItem };

export function mergeRequestKey(item: Pick<MergeRequestItem, 'configId' | 'iid'>) {
  return `${item.configId}-${item.iid}`;
}

function lastActivityTime(item: MergeRequestItem) {
  return parseBusinessTimestamp(item.updatedAt || item.createdAt || '').getTime() || 0;
}

export function byLatestActivity(left: MergeRequestItem, right: MergeRequestItem) {
  return lastActivityTime(right) - lastActivityTime(left);
}

export const authorLabel = (item: MergeRequestItem) => item.authorName || item.authorUsername || '';

export function distinctLabels(items: MergeRequestItem[], label: (item: MergeRequestItem) => string) {
  return Array.from(new Set(items.map(label).filter(Boolean)));
}

export function isOpen(item: MergeRequestItem) {
  return item.state === 'opened';
}

function matchesSearch(item: MergeRequestItem, query: string, relatedTask?: RelatedTaskMatch) {
  return [
    item.title,
    item.description,
    item.projectName,
    item.projectId,
    item.authorName,
    item.authorUsername,
    item.sourceBranch,
    relatedTask?.task?.title,
    `!${item.iid}`,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
    .includes(query);
}

const SORTERS: Record<SortMode, (left: MergeRequestItem, right: MergeRequestItem) => number> = {
  'title-asc': (left, right) => left.title.localeCompare(right.title),
  'updated-asc': (left, right) => lastActivityTime(left) - lastActivityTime(right),
  'updated-desc': byLatestActivity,
};

/**
 * Uses only fields the list carries. Pipeline, approvals, conflicts and assignee come with the detail of one request,
 * so the list cannot be filtered by them.
 */
export function selectQueue(
  items: MergeRequestItem[],
  criteria: MergeRequestQueueCriteria,
  relatedTasks: ReadonlyMap<string, RelatedTaskMatch>,
) {
  const query = criteria.searchQuery.trim().toLowerCase();
  return items
    .filter(
      item =>
        (!criteria.configId || item.configId === criteria.configId) &&
        (criteria.state === 'all' || item.state === criteria.state) &&
        (criteria.author === 'all' || authorLabel(item) === criteria.author) &&
        (!query || matchesSearch(item, query, relatedTasks.get(mergeRequestKey(item)))),
    )
    .sort(SORTERS[criteria.sortMode]);
}

/** The open requests that the overview lists. */
export function selectAttentionItems(items: MergeRequestItem[]) {
  return items.filter(isOpen).slice(0, ATTENTION_ITEM_LIMIT);
}

export function buildRepositoryRows(configs: GitLabConfig[], mergeRequests: MergeRequestItem[]): RepositoryRow[] {
  return configs.map(config => {
    const items = mergeRequests.filter(item => item.configId === config.id);
    return { config, openCount: items.filter(isOpen).length, latest: [...items].sort(byLatestActivity)[0] };
  });
}
