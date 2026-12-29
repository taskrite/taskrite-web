import { parseBusinessTimestamp } from '@/lib/format/businessTime';
import { getProfileImageValue } from '@/lib/images/profileImageUrl';
import type { ProjectUserOption, SubTask, Task, TaskGitCommit, TaskHistoryEntry } from '../../types';
import { buildDisplayName, extractDateOnly } from '../taskDisplay';
import { PLANNING_FIELD_KEYS } from '../../api/taskData';
import { field, list, text } from '@/lib/api/payload';

const clientSortAtOf = (value: object) => Number(('clientSortAt' in value ? value.clientSortAt : undefined) ?? 0);

export type TaskUpdatePayload = {
  productId: number | string;
  title: string;
  description: string;
  productColumnId: Task['productColumnId'];
  priority: Task['priority'];
  assignee: string;
  assigneeId: Task['assigneeId'] | null;
  assigneePrincipalId: Task['assigneePrincipalId'];
  dueDate: string | null;
  tags: unknown[];
  sprintIds?: number[];
  expectedSprintRevision?: number;
  expectedRevision?: string;
  storyPoints: number | null;
  backlogOrder: number | null;
  branchName: string | null;
};

export const toLocalDateTimeString = (date = new Date()) => {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  const hours = `${date.getHours()}`.padStart(2, '0');
  const minutes = `${date.getMinutes()}`.padStart(2, '0');
  const seconds = `${date.getSeconds()}`.padStart(2, '0');
  const milliseconds = `${date.getMilliseconds()}`.padStart(3, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}.${milliseconds}`;
};

export const toLocalDateTimeStringFromValue = (value?: string | number | Date | null) => {
  const date = value ? new Date(value) : new Date();
  return toLocalDateTimeString(Number.isNaN(date.getTime()) ? new Date() : date);
};

export const mergeTaskCommentsNewestFirst = (
  incoming: Task['comments'] = [],
  current: Task['comments'] = [],
  deletedCommentIds: ReadonlySet<number> = new Set(),
) => {
  const merged: Task['comments'] = [];
  for (const comment of [...incoming, ...current]) {
    if (!comment) continue;
    if (deletedCommentIds.has(Number(comment.id))) continue;

    const existingIndex = comment.id ? merged.findIndex(item => item.id === comment.id) : -1;
    if (existingIndex >= 0) {
      const existing = merged[existingIndex];
      const existingSortAt = clientSortAtOf(existing);
      const commentSortAt = clientSortAtOf(comment);
      const existingTime = parseBusinessTimestamp(existing.createdAt || 0).getTime();
      const commentTime = parseBusinessTimestamp(comment.createdAt || 0).getTime();

      if (
        (!Number.isNaN(commentSortAt) && commentSortAt > existingSortAt) ||
        (!commentSortAt &&
          !existingSortAt &&
          !Number.isNaN(commentTime) &&
          (Number.isNaN(existingTime) || commentTime > existingTime))
      ) {
        merged[existingIndex] = comment;
      }

      continue;
    }

    merged.push(comment);
  }

  return merged.sort((first, second) => {
    const firstSortAt = clientSortAtOf(first);
    const secondSortAt = clientSortAtOf(second);
    if (!Number.isNaN(firstSortAt) && !Number.isNaN(secondSortAt) && firstSortAt !== secondSortAt) {
      return secondSortAt - firstSortAt;
    }

    const firstTime = parseBusinessTimestamp(first.createdAt || 0).getTime();
    const secondTime = parseBusinessTimestamp(second.createdAt || 0).getTime();
    if (!Number.isNaN(firstTime) && !Number.isNaN(secondTime) && firstTime !== secondTime) {
      return secondTime - firstTime;
    }

    const firstId = Number(first.id || 0);
    const secondId = Number(second.id || 0);
    if (!Number.isNaN(firstId) && !Number.isNaN(secondId)) return secondId - firstId;
    return 0;
  });
};

/**
 * Realtime payloads carry no planning fields, so a task first seen through realtime has them undefined.
 * A same-revision list reload must still fill them in, or the card misses its type, epic and blockers.
 */
const fillMissingPlanningFields = (current: Task, incoming: Task): Task => {
  const filled: Partial<Task> = {};
  for (const key of PLANNING_FIELD_KEYS) {
    if (current[key] === undefined && incoming[key] !== undefined)
      (filled as Record<string, unknown>)[key] = incoming[key];
  }
  return Object.keys(filled).length ? { ...current, ...filled } : current;
};

export const mergeTasksPreservingLiveFields = (
  incomingTasks: Task[],
  currentTasks: Task[],
  selectedTask?: Task | null,
  deletedCommentIds: ReadonlySet<number> = new Set(),
) => {
  const currentById = new Map(currentTasks.map(task => [task.id, task]));
  if (selectedTask) currentById.set(selectedTask.id, selectedTask);

  return incomingTasks.map(incomingTask => {
    const currentTask = currentById.get(incomingTask.id);
    if (!currentTask) return incomingTask;
    if (incomingTask.summaryOnly && isStaleTaskRealtimeUpdate(incomingTask, currentTask)) {
      return {
        ...fillMissingPlanningFields(currentTask, incomingTask),
        comments: mergeTaskCommentsNewestFirst([], currentTask.comments ?? [], deletedCommentIds),
      };
    }

    const incomingComments = Array.isArray(incomingTask.comments) ? incomingTask.comments : [];
    const currentComments = Array.isArray(currentTask.comments) ? currentTask.comments : [];
    const incomingAttachments = Array.isArray(incomingTask.attachments) ? incomingTask.attachments : [];
    const currentAttachments = Array.isArray(currentTask.attachments) ? currentTask.attachments : [];

    const incomingRevision = incomingTask.revision?.slice(2).toUpperCase();
    const selectedRevision = selectedTask?.revision?.slice(2).toUpperCase();
    const hasNewerCanonical = incomingRevision && selectedRevision && incomingRevision > selectedRevision;
    const liveTask = selectedTask?.id === incomingTask.id && !hasNewerCanonical ? selectedTask : incomingTask;

    return {
      ...incomingTask,
      ...liveTask,
      ...(incomingTask.summaryOnly
        ? {
            commentCount: incomingTask.commentCount,
            attachmentCount: incomingTask.attachmentCount,
            subtaskCount: incomingTask.subtaskCount,
            completedSubtaskCount: incomingTask.completedSubtaskCount,
          }
        : {}),
      comments:
        incomingComments.length > 0 || currentComments.length > 0
          ? mergeTaskCommentsNewestFirst(incomingComments, currentComments, deletedCommentIds)
          : [],
      attachments: incomingAttachments.length > 0 ? incomingAttachments : currentAttachments,
    };
  });
};

const parseTaskTimestamp = (value?: string | null) => {
  if (!value) return 0;
  const timestamp = new Date(value).getTime();
  return Number.isNaN(timestamp) ? 0 : timestamp;
};

export const isStaleTaskRealtimeUpdate = (incoming: Task, current?: Task | null) => {
  if (!current) return false;

  if (current.revision) {
    if (!incoming.revision || !/^0x[0-9a-f]{16}$/i.test(incoming.revision)) return true;
    return incoming.revision.slice(2).toUpperCase() < current.revision.slice(2).toUpperCase();
  }
  const incomingUpdatedAt = parseTaskTimestamp(incoming.updatedAt);
  const currentUpdatedAt = parseTaskTimestamp(current.updatedAt);

  return incomingUpdatedAt > 0 && currentUpdatedAt > 0 && incomingUpdatedAt < currentUpdatedAt;
};

/** Roll back only the fields still owned by this optimistic move. */
export const rollbackOptimisticTaskMove = (
  current: Task,
  original: Task,
  attemptedColumnId: number,
  attemptedBranch: string | null,
): Task => {
  if (
    current.id !== original.id ||
    current.productColumnId !== attemptedColumnId ||
    (current.branchName ?? null) !== attemptedBranch ||
    isStaleTaskRealtimeUpdate(original, current)
  )
    return current;
  return { ...current, productColumnId: original.productColumnId, branchName: original.branchName ?? null };
};

/**
 * Hub events and update responses carry only sprint ids (SprintIds / Sprints[{Id}]), not SprintId or sprint names.
 * Spreading them over the current task wiped the open task's sprint label and selection. Keep what is still known:
 * the current sprint while it is still in the incoming id list, and names for sprints that are still assigned.
 * An incoming payload with no sprint ids at all still clears the sprint (the task left every sprint).
 */
const reconcileIncomingSprintFields = (
  current: Task,
  incoming: Task,
): Pick<Task, 'sprintId' | 'sprintName' | 'sprints'> => {
  const incomingIds = new Set<number>(
    [
      ...(Array.isArray(incoming.sprintIds) ? incoming.sprintIds : []),
      ...(Array.isArray(incoming.sprints) ? incoming.sprints.map(sprint => Number(sprint.id)) : []),
      ...(incoming.sprintId != null ? [Number(incoming.sprintId)] : []),
    ].filter(id => Number.isFinite(id) && id > 0),
  );
  const knownNames = new Map<number, string>();
  for (const sprint of current.sprints ?? []) if (sprint?.name) knownNames.set(Number(sprint.id), sprint.name);
  if (current.sprintId != null && current.sprintName) knownNames.set(Number(current.sprintId), current.sprintName);
  const sprintId =
    incoming.sprintId != null
      ? incoming.sprintId
      : current.sprintId != null && incomingIds.has(Number(current.sprintId))
        ? current.sprintId
        : ([...incomingIds][0] ?? null);
  const sprintName = incoming.sprintName || (sprintId != null ? (knownNames.get(Number(sprintId)) ?? null) : null);
  const incomingSprints =
    Array.isArray(incoming.sprints) && incoming.sprints.length > 0
      ? incoming.sprints
      : [...incomingIds].map(id => ({ id, name: '', isCurrent: false }));
  const sprints = incomingSprints.map(sprint => ({
    ...sprint,
    name: sprint.name || knownNames.get(Number(sprint.id)) || '',
  }));
  return { sprintId, sprintName, sprints };
};

export const mergeRealtimeTaskUpdate = (
  current: Task,
  incoming: Task,
  deletedCommentIds: ReadonlySet<number> = new Set(),
): Task => {
  if (isStaleTaskRealtimeUpdate(incoming, current)) {
    return current;
  }

  return {
    ...current,
    ...incoming,
    ...reconcileIncomingSprintFields(current, incoming),
    // Task payloads (REST detail, hub events) do not carry manual ranks; only list loads and TaskOrderChanged do.
    boardRank: incoming.boardRank ?? current.boardRank,
    backlogRank: incoming.backlogRank ?? current.backlogRank,
    ...(incoming.summaryOnly && !current.summaryOnly
      ? {
          description: current.description,
          summaryOnly: false,
          attachments: current.attachments,
          comments: current.comments,
        }
      : {}),
    comments: mergeTaskCommentsNewestFirst(
      Array.isArray(incoming.comments) ? incoming.comments : [],
      Array.isArray(current.comments) ? current.comments : [],
      deletedCommentIds,
    ),
    attachments:
      Array.isArray(incoming.attachments) && incoming.attachments.length > 0
        ? mergeTaskAttachmentsUnique(current.attachments ?? [], incoming.attachments)
        : (current.attachments ?? []),
  };
};

export const mergeRealtimeTaskIntoList = (
  tasks: Task[],
  incoming: Task,
  deletedCommentIds: ReadonlySet<number> = new Set(),
) => {
  const existingIndex = tasks.findIndex(task => task.id === incoming.id);
  if (existingIndex < 0) {
    return [incoming, ...tasks];
  }

  const merged = mergeRealtimeTaskUpdate(tasks[existingIndex], incoming, deletedCommentIds);
  if (merged === tasks[existingIndex]) return tasks;
  const nextTasks = [...tasks];
  nextTasks[existingIndex] = merged;
  return nextTasks;
};

export const mergeTaskAttachmentsUnique = (current: Task['attachments'] = [], incoming: Task['attachments'] = []) => {
  const merged: Task['attachments'] = [];
  for (const attachment of [...current, ...incoming]) {
    if (!attachment) continue;
    const attachmentId = Number(attachment.id);
    const existingIndex =
      !Number.isNaN(attachmentId) && attachmentId > 0 ? merged.findIndex(item => Number(item.id) === attachmentId) : -1;

    if (existingIndex >= 0) {
      merged[existingIndex] = { ...merged[existingIndex], ...attachment };
    } else {
      merged.push(attachment);
    }
  }
  return merged;
};

export function normalizeTagsForApi(tags: unknown): unknown[] {
  try {
    if (Array.isArray(tags)) return tags;
    if (typeof tags !== 'string') return [];

    const raw = tags.trim();
    if (!raw) return [];

    if ((raw.startsWith('[') && raw.endsWith(']')) || (raw.startsWith('{') && raw.endsWith('}'))) {
      try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [parsed];
      } catch {
        return raw
          .split(',')
          .map(tag => tag.trim())
          .filter(Boolean);
      }
    }

    return raw
      .split(',')
      .map(tag => tag.trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

export const buildTaskUpdatePayload = (
  task: Task,
  productId: number | string,
  overrides: Partial<TaskUpdatePayload> = {},
): TaskUpdatePayload => ({
  productId,
  title: task.title,
  description: task.description || '',
  productColumnId: task.productColumnId,
  priority: task.priority || 'medium',
  assignee: task.assignee,
  assigneeId: task.assigneeId ?? null,
  assigneePrincipalId: task.assigneePrincipalId,
  dueDate: task.dueDate || null,
  tags: normalizeTagsForApi(task.tags),
  expectedSprintRevision: task.sprintRevision,
  expectedRevision: task.revision,
  storyPoints: task.storyPoints ?? null,
  backlogOrder: task.backlogOrder ?? null,
  branchName: task.branchName ?? null,
  ...overrides,
});

const normalizeProjectUserOption = (item: unknown): ProjectUserOption => ({
  userId: Number(field(item, 'userId', 'UserId', 'id', 'ID') ?? 0),
  principalId: Number(field(item, 'principalId', 'PrincipalId', 'userId', 'UserId', 'id', 'ID') ?? 0),
  name: buildDisplayName(item),
  username: text(item, ['username', 'Username']),
  avatarUrl: getProfileImageValue(item) ?? null,
  profileImageUrl: (field(item, 'ProfileImageUrl', 'profileImageUrl') ?? null) as ProjectUserOption['profileImageUrl'],
  type: 'USER',
});

export const normalizeProjectUserOptions = (items: unknown): ProjectUserOption[] =>
  Array.isArray(items)
    ? items.map(normalizeProjectUserOption).filter(user => user.userId > 0 && user.principalId > 0)
    : [];

export const normalizeAssignableEntities = (
  payload: unknown,
): {
  users: ProjectUserOption[];
} => {
  const usersData: unknown[] = Array.isArray(field(payload, 'users')) ? list(payload, 'users') : list(payload, 'Users');

  return {
    users: normalizeProjectUserOptions(usersData),
  };
};

export const normalizeTaskGitCommit = (item: unknown): TaskGitCommit => {
  type Commit = TaskGitCommit;
  const stats = field(item, 'stats');
  return {
    sha: text(item, ['sha', 'id']),
    shortSha: text(item, ['shortSha', 'short_id', 'shortId']),
    title: text(item, ['title']),
    message: (field(item, 'message') ?? '') as Commit['message'],
    authorName: text(item, ['authorName', 'author_name']),
    committedDate: text(item, ['committedDate', 'committed_date', 'created_at']),
    webUrl: (field(item, 'webUrl', 'web_url') ?? '') as Commit['webUrl'],
    additions: (field(item, 'additions') ?? field(stats, 'additions') ?? null) as Commit['additions'],
    deletions: (field(item, 'deletions') ?? field(stats, 'deletions') ?? null) as Commit['deletions'],
    totalChanges: (field(item, 'totalChanges') ?? field(stats, 'total') ?? null) as Commit['totalChanges'],
    pipelineStatus: (field(item, 'pipelineStatus', 'status') ??
      field(field(item, 'last_pipeline'), 'status') ??
      null) as Commit['pipelineStatus'],
  };
};

export const normalizeTaskHistoryEntry = (entry: unknown): TaskHistoryEntry => {
  type Entry = TaskHistoryEntry;
  return {
    id: field(entry, 'id', 'ID') as Entry['id'],
    taskId: field(entry, 'taskId', 'TaskId', 'Task_ID') as Entry['taskId'],
    actionType: (field(entry, 'actionType', 'ActionType', 'Action_Type') ?? '') as Entry['actionType'],
    fieldChanged: (field(entry, 'fieldChanged', 'FieldChanged', 'Field_Changed') ?? null) as Entry['fieldChanged'],
    oldValue: (field(entry, 'oldValue', 'OldValue', 'Old_Value') ?? null) as Entry['oldValue'],
    newValue: (field(entry, 'newValue', 'NewValue', 'New_Value') ?? null) as Entry['newValue'],
    actorUserId: (field(entry, 'actorUserId', 'ActorUserId', 'Actor_User_ID') ?? null) as Entry['actorUserId'],
    actorName: (field(entry, 'actorName', 'ActorName', 'Actor_Name') ?? null) as Entry['actorName'],
    actorDepartment: (field(entry, 'actorDepartment', 'ActorDepartment', 'Actor_Department') ??
      null) as Entry['actorDepartment'],
    notes: (field(entry, 'notes', 'Notes') ?? null) as Entry['notes'],
    createdAt: extractDateOnly(field(entry, 'createdAt', 'CreatedAt', 'Created_At') as string | undefined),
  };
};

export const normalizeTaskHistoryEntries = (items: unknown): TaskHistoryEntry[] =>
  Array.isArray(items) ? items.map(normalizeTaskHistoryEntry) : [];

export const normalizeSubTaskPayload = (payload: unknown, fallbackTaskId: number, fallbackTitle = ''): SubTask => ({
  id: Number(field(payload, 'id', 'Id', 'subTaskId', 'SubTaskId') ?? Date.now()),
  taskId: Number(field(payload, 'taskId', 'TaskId') ?? fallbackTaskId),
  title: (field(payload, 'title', 'Title') ?? fallbackTitle) as SubTask['title'],
  isCompleted: Boolean(field(payload, 'isCompleted', 'IsCompleted') ?? false),
  assignee: (field(payload, 'assignee', 'Assignee') ?? '') as SubTask['assignee'],
  assigneeId: field(payload, 'assigneeId', 'AssigneeId') as SubTask['assigneeId'],
  createdAt: (field(payload, 'createdAt', 'CreatedAt') ?? toLocalDateTimeString()) as SubTask['createdAt'],
  completedAt: field(payload, 'completedAt', 'CompletedAt') as SubTask['completedAt'],
});

export const mergeSubtasksUnique = (current: SubTask[] = [], incoming: SubTask[] = []) => {
  return [...current, ...incoming].reduce<SubTask[]>((items, subtask) => {
    const subtaskId = Number(subtask.id);
    const existingIndex =
      !Number.isNaN(subtaskId) && subtaskId > 0
        ? items.findIndex(item => Number(item.id) === subtaskId)
        : items.findIndex(
            item =>
              Number(item.taskId) === Number(subtask.taskId) &&
              (item.title || '').trim().toLowerCase() === (subtask.title || '').trim().toLowerCase(),
          );

    if (existingIndex >= 0) {
      const nextItems = [...items];
      nextItems[existingIndex] = { ...nextItems[existingIndex], ...subtask };
      return nextItems;
    }

    return [...items, subtask];
  }, []);
};
