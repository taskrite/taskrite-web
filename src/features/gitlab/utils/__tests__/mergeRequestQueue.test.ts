import type { GitLabConfig, MergeRequestItem, RelatedTaskMatch } from '../../types';
import {
  buildRepositoryRows,
  selectAttentionItems,
  selectQueue,
  type MergeRequestQueueCriteria,
} from '../mergeRequestQueue';
import { summarizeOverview } from '../overviewSummary';

const mr = (iid: number, extra: Partial<MergeRequestItem> = {}): MergeRequestItem => ({
  configId: 3,
  projectId: 'group/project',
  baseUrl: 'https://gitlab.invalid',
  id: iid,
  iid,
  title: `Request ${iid}`,
  state: 'opened',
  draft: false,
  ...extra,
});
const criteria = (extra: Partial<MergeRequestQueueCriteria> = {}): MergeRequestQueueCriteria => ({
  searchQuery: '',
  state: 'all',
  sortMode: 'updated-desc',
  configId: 0,
  author: 'all',
  ...extra,
});
const noTasks = new Map<string, RelatedTaskMatch>();
const iids = (items: MergeRequestItem[]) => items.map(item => item.iid);

test('the queue combines filters and falls back from name to username', () => {
  const items = [
    mr(1, { authorName: 'Anna', authorUsername: 'anna' }),
    mr(2, { authorUsername: 'joe' }),
    mr(3, { authorUsername: 'joe', state: 'merged' }),
  ];
  expect(iids(selectQueue(items, criteria({ author: 'joe' }), noTasks))).toEqual([2, 3]);
  expect(iids(selectQueue(items, criteria({ author: 'joe', state: 'opened' }), noTasks))).toEqual([2]);
});

test('sorting uses the last activity and does not reorder the source list', () => {
  const items = [
    mr(1, { title: 'b', updatedAt: '2026-03-01T10:00:00Z' }),
    mr(2, { title: 'a', createdAt: '2026-03-03T10:00:00Z' }),
    mr(3, { title: 'c', updatedAt: '2026-03-02T10:00:00Z' }),
  ];
  expect(iids(selectQueue(items, criteria(), noTasks))).toEqual([2, 3, 1]);
  expect(iids(selectQueue(items, criteria({ sortMode: 'updated-asc' }), noTasks))).toEqual([1, 3, 2]);
  expect(iids(selectQueue(items, criteria({ sortMode: 'title-asc' }), noTasks))).toEqual([2, 1, 3]);
  expect(iids(items)).toEqual([1, 2, 3]);
});

test('attention items are the open requests, at most eight', () => {
  const items = [mr(20, { state: 'merged' }), ...Array.from({ length: 10 }, (_, index) => mr(index + 1))];
  expect(iids(selectAttentionItems(items))).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
});

test('repository rows count open requests and take the pipeline of the latest one', () => {
  const configs = [{ id: 3 }, { id: 4 }] as GitLabConfig[];
  const [row, empty] = buildRepositoryRows(configs, [
    mr(1, { updatedAt: '2026-03-01T10:00:00Z' }),
    mr(2, { updatedAt: '2026-03-05T10:00:00Z', state: 'merged' }),
  ]);
  expect(row).toMatchObject({ openCount: 1, latest: { iid: 2 } });
  expect(empty).toMatchObject({ openCount: 0, latest: undefined });
});

test('every saved view has a count that the lists can answer', () => {
  const mergeRequests = [mr(1), mr(2, { state: 'merged' })];
  const counts = (failedPipelineCount: number | null) =>
    summarizeOverview({ mergeRequests, listAvailable: true, failedPipelineCount }).counts;
  expect(counts(null)).toEqual({ 'all-open': 1, 'failed-pipelines': null, 'recently-merged': 1 });
  expect(counts(2)['failed-pipelines']).toBe(2);
});
