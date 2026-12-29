import type { TaskHistoryGroup } from '../components/activity/TaskHistoryPanel';
import type { Task, TaskHistoryEntry } from '../types';

type Comment = Task['comments'][number];
export type ActivityEvent =
  { kind: 'comment'; comment: Comment; at: number } | { kind: 'history'; group: TaskHistoryGroup; at: number };

const ACTIVITY_GROUP_WINDOW_MS = 10 * 60 * 1000;

const commentTime = (comment: Comment) =>
  Number((comment as Comment & { clientSortAt?: number }).clientSortAt) || Date.parse(comment.createdAt) || 0;
const sameActor = (a: TaskHistoryEntry, b: TaskHistoryEntry) =>
  (a.actorUserId ?? null) === (b.actorUserId ?? null) && (a.actorName ?? '') === (b.actorName ?? '');

/**
 * The "All" activity stream, newest first. Field changes one person made in one sitting (consecutive in the
 * stream and within ten minutes of each other) collapse into one expandable row, as in Jira; a comment in
 * between always starts a new row so the conversation keeps its place.
 */
export function buildActivityStream(
  comments: readonly Comment[],
  history: readonly TaskHistoryEntry[],
  windowMs = ACTIVITY_GROUP_WINDOW_MS,
): ActivityEvent[] {
  const merged = [
    ...comments.map(comment => ({ kind: 'comment' as const, comment, at: commentTime(comment) })),
    ...history.map((entry, index) => ({
      kind: 'history' as const,
      entry,
      index,
      at: Date.parse(entry.createdAt) || 0,
    })),
  ].sort((a, b) => b.at - a.at);
  const stream: ActivityEvent[] = [];
  let lastAt = 0;
  for (const item of merged) {
    if (item.kind === 'comment') {
      stream.push(item);
      continue;
    }
    const previous = stream[stream.length - 1];
    if (
      previous?.kind === 'history' &&
      sameActor(previous.group.representative, item.entry) &&
      Math.abs(lastAt - item.at) <= windowMs
    ) {
      previous.group.entries.push(item.entry);
    } else {
      stream.push({
        kind: 'history',
        at: item.at,
        group: {
          key: `activity-${item.entry.id ?? `i${item.index}`}`,
          representative: item.entry,
          entries: [item.entry],
        },
      });
    }
    lastAt = item.at;
  }
  return stream;
}
