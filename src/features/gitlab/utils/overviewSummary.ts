import { isOpen } from './mergeRequestQueue';
import type { MergeRequestItem, ViewPreset } from '../types';

export type OverviewSummary = {
  /** False until the merge request list was read successfully. */
  listAvailable: boolean;
  /** Number behind each saved view; null while it is unknown. */
  counts: Record<ViewPreset, number | null>;
};

export function summarizeOverview({
  mergeRequests,
  listAvailable,
  failedPipelineCount,
}: {
  mergeRequests: MergeRequestItem[];
  listAvailable: boolean;
  /** Null while the pipelines are unknown. */
  failedPipelineCount: number | null;
}): OverviewSummary {
  const countOf = (matches: (item: MergeRequestItem) => boolean) => mergeRequests.filter(matches).length;
  return {
    listAvailable,
    counts: {
      'all-open': countOf(isOpen),
      'failed-pipelines': failedPipelineCount,
      'recently-merged': countOf(item => item.state === 'merged'),
    },
  };
}
