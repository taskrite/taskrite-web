import { errorMessage } from '@/lib/api/errorShape';
import { getProfileImageValue } from '@/lib/images/profileImageUrl';
import { field, list, type EitherCase } from '@/lib/api/payload';
import { extractDateOnly } from '../utils/taskDisplay';
import { normalizeTaskType } from '../utils/planning/taskPlanning';
import { requestProductSprints, requestProductTasks, requestSprintTasks } from './taskReadRequests';

export type TaskStatus = 'todo' | 'in-progress' | 'review' | 'ready-to-deploy' | 'production';
export type TaskPriority = 'low' | 'medium' | 'high' | 'critical';
export type SprintStatus = 'planned' | 'active' | 'completed' | 'cancelled';

export interface SubTask {
  id: number;
  taskId: number;
  title: string;
  isCompleted: boolean;
  assignee?: string;
  assigneeId?: number;
  createdAt: string;
  completedAt?: string;
}

export interface TaskComment {
  id: number;
  author: string;
  authorId: number | null;
  authorType?: string | null;
  authorUserId?: number | null;
  avatarUrl?: string | null;
  profileImageUrl?: string | null;
  text: string;
  createdAt: string;
}

export interface TaskAttachment {
  id: number;
  name: string;
  url: string;
  size: string;
  uploadedAt: string;
}

export interface TaskItem {
  summaryOnly?: boolean;
  commentCount?: number;
  attachmentCount?: number;
  subtaskCount?: number;
  completedSubtaskCount?: number;
  revision?: string;
  id: number;
  productId?: number;
  title: string;
  description: string;
  status: TaskStatus;
  productColumnId?: number;
  priority: TaskPriority;
  assignee: string;
  assigneeId?: number;
  assigneePrincipalId?: number | null;
  assigneeType?: string | null;
  assigneeUserId?: number | null;
  assigneeAvatarUrl?: string | null;
  assigneeProfileImageUrl?: string | null;
  dueDate: string;
  createdAt: string;
  tags: string[] | string;
  comments: TaskComment[];
  attachments: TaskAttachment[];
  subtasks?: SubTask[];
  sprintId?: number | null;
  sprintName?: string | null;
  sprintIds?: number[];
  sprintRevision?: number;
  sprints?: Array<{ id: number; name: string; isCurrent?: boolean; addedAt?: string | null }>;
  storyPoints?: number | null;
  backlogOrder?: number | null;
  boardRank?: number | null;
  backlogRank?: number | null;
  branchName?: string | null;
  /** Business-analysis planning fields. Undefined when the payload did not carry them. */
  taskType?: import('../utils/planning/taskPlanning').TaskType;
  parentTaskId?: number | null;
  parentTaskTitle?: string | null;
  acceptanceCriteria?: string | null;
  originalEstimateMinutes?: number | null;
  remainingEstimateMinutes?: number | null;
  /** Blocking tasks that are not done yet. */
  openBlockerCount?: number;
}

export interface SprintItem {
  sprintRevision?: number;
  id: number;
  productId: number;
  name: string;
  goal?: string;
  startDate?: string;
  endDate?: string;
  status: SprintStatus;
  isBacklog?: boolean;
  capacityPoints?: number | null;
  targetStoryPoints?: number | null;
  createdAt?: string;
  reviewNotes?: string | null;
  retrospectiveNotes?: string | null;
}

export interface PaginatedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface CreateSprintPayload {
  productId: number;
  name: string;
  goal?: string;
  startDate?: string;
  endDate?: string;
  durationWeeks?: number | null;
  capacityPoints?: number | null;
  targetStoryPoints?: number | null;
}

// Task payloads as the API and SignalR send them, in either casing. Values are what the server serializes.
type WireComment = EitherCase<{
  id: number;
  author: string;
  authorId: number | null;
  principalId: number | null;
  authorType: string | null;
  authorUserId: number | null;
  profileImageUrl: string | null;
  text: string;
  createdAt: string;
}> &
  Record<string, unknown>;
type WireAttachment = EitherCase<{ id: number; name: string; url: string; size: string; uploadedAt: string }>;
type WireTaskSprint = EitherCase<{ id: number; name: string; isCurrent: boolean; addedAt: string | null }>;
export type WireTask = EitherCase<{
  id: number;
  statusLabel: string | null;
  productId: number;
  title: string;
  description: string;
  status: string;
  productColumnId: number;
  priority: string;
  assignee: string;
  assigneeId: number;
  assigneePrincipalId: number | null;
  assigneeType: string | null;
  assigneeUserId: number | null;
  assigneeAvatarUrl: string;
  assigneeProfileImageUrl: string;
  assigneeUser: unknown;
  assignedTo: unknown;
  assigneeDetails: unknown;
  dueDate: string;
  createdAt: string;
  tags: string[] | string | null;
  comments: WireComment[];
  attachments: WireAttachment[];
  sprintId: number | null;
  sprintRevision: number | string;
  revision: unknown;
  sprintName: string | null;
  sprintIds: Array<number | string>;
  sprints: WireTaskSprint[];
  storyPoints: number | null;
  backlogOrder: number | null;
  boardRank: number | null;
  backlogRank: number | null;
  branchName: string | null;
  taskType: string | null;
}> &
  Record<string, unknown>;
export type WireSprint = EitherCase<{
  sprintRevision: number;
  id: number;
  productId: number;
  name: string;
  goal: string;
  startDate: string;
  endDate: string;
  status: string;
  isBacklog: boolean;
  capacityPoints: number | null;
  targetStoryPoints: number | null;
  createdAt: string;
  reviewNotes: string | null;
  retrospectiveNotes: string | null;
}>;

function getAssigneeProfileImageValue(task: WireTask): string | undefined {
  const assigneeSource =
    task?.assigneeUser ??
    task?.AssigneeUser ??
    task?.assignedTo ??
    task?.AssignedTo ??
    task?.assigneeDetails ??
    task?.AssigneeDetails;

  return (
    task?.AssigneeAvatarUrl ??
    task?.assigneeAvatarUrl ??
    task?.AssigneeProfileImageUrl ??
    task?.assigneeProfileImageUrl ??
    getProfileImageValue(assigneeSource) ??
    getProfileImageValue(task)
  );
}

const mapArray = <Raw, Item>(value: Raw[] | null | undefined, normalize: (raw: Raw) => Item): Item[] =>
  Array.isArray(value) ? value.map(item => normalize(item)) : [];

/** Tags arrive as a list, as a JSON list or as plain text; text that is not JSON is kept as it is. */
function parseWireTags(rawTags: WireTask['tags']): TaskItem['tags'] {
  if (!rawTags) return [];
  if (Array.isArray(rawTags)) return rawTags;
  if (typeof rawTags !== 'string') return [];
  try {
    return JSON.parse(rawTags);
  } catch {
    return rawTags;
  }
}

const normalizeComment = (comment: WireComment): TaskComment => ({
  id: (comment.Id || comment.id) as number,
  author: comment.Author || comment.author || '',
  authorId: comment.AuthorId ?? comment.authorId ?? comment.PrincipalId ?? comment.principalId ?? null,
  authorType: comment.AuthorType ?? comment.authorType ?? null,
  authorUserId: comment.AuthorUserId ?? comment.authorUserId ?? null,
  avatarUrl: getProfileImageValue(comment) ?? null,
  profileImageUrl: comment.ProfileImageUrl ?? comment.profileImageUrl ?? null,
  text: comment.Text || comment.text || '',
  createdAt: comment.CreatedAt || comment.createdAt || '',
});

const normalizeAttachment = (attachment: WireAttachment): TaskAttachment => ({
  id: (attachment.Id || attachment.id) as number,
  name: attachment.Name || attachment.name || '',
  url: attachment.Url || attachment.url || '',
  size: attachment.Size || attachment.size || '',
  uploadedAt: extractDateOnly(attachment.UploadedAt || attachment.uploadedAt),
});

const normalizeTaskSprint = (sprint: WireTaskSprint) => ({
  id: (sprint.Id || sprint.id) as number,
  name: sprint.Name || sprint.name || '',
  isCurrent: Boolean(sprint.IsCurrent ?? sprint.isCurrent),
  addedAt: sprint.AddedAt ?? sprint.addedAt ?? null,
});

/** Accepts any task payload from the API or SignalR; see WireTask for the fields it reads. */
export function normalizeTask(raw: unknown): TaskItem {
  const task = raw as WireTask;
  const assigneeProfileImageValue = getAssigneeProfileImageValue(task);
  const revision = task.Revision ?? task.revision;

  const statusLabel = task.StatusLabel ?? task.statusLabel;

  const normalized: TaskItem = {
    ...task,
    ...(statusLabel ? { statusLabel } : {}),
    id: (task.Id || task.id) as number,
    productId: task.ProductId || task.productId,
    title: task.Title || task.title || '',
    description: task.Description || task.description || '',
    status: (task.Status || task.status || 'todo') as TaskStatus,
    productColumnId: task.ProductColumnId || task.productColumnId,
    priority: (task.Priority || task.priority || 'medium') as TaskPriority,
    assignee: task.Assignee || task.assignee || '',
    assigneeId: task.AssigneeId || task.assigneeId,
    assigneePrincipalId: task.AssigneePrincipalId ?? task.assigneePrincipalId ?? null,
    assigneeType: task.AssigneeType ?? task.assigneeType ?? null,
    assigneeUserId: task.AssigneeUserId ?? task.assigneeUserId ?? null,
    assigneeAvatarUrl: assigneeProfileImageValue ?? null,
    assigneeProfileImageUrl: assigneeProfileImageValue ?? null,
    dueDate: extractDateOnly(task.DueDate || task.dueDate),
    createdAt: extractDateOnly(task.CreatedAt || task.createdAt),
    tags: parseWireTags(task.Tags ?? task.tags),
    comments: mapArray(task.Comments || task.comments, normalizeComment),
    attachments: mapArray(task.Attachments || task.attachments, normalizeAttachment),
    sprintId: task.SprintId ?? task.sprintId ?? null,
    sprintRevision: Number(task.SprintRevision ?? task.sprintRevision ?? 0),
    revision: typeof revision === 'string' ? revision : undefined,
    sprintName: task.SprintName ?? task.sprintName ?? null,
    sprintIds: mapArray(task.SprintIds || task.sprintIds, Number).filter(id => !Number.isNaN(id)),
    sprints: mapArray(task.Sprints || task.sprints, normalizeTaskSprint),
    storyPoints: task.StoryPoints ?? task.storyPoints ?? null,
    backlogOrder: task.BacklogOrder ?? task.backlogOrder ?? null,
    // Absent (undefined) in realtime payloads, so merges keep the last known rank.
    boardRank: task.BoardRank ?? task.boardRank ?? undefined,
    backlogRank: task.BacklogRank ?? task.backlogRank ?? undefined,
    branchName: task.BranchName ?? task.branchName ?? null,
    // Realtime payloads do not carry planning fields: leave them undefined so merges keep the last known values.
    taskType: normalizeTaskType(task.TaskType ?? task.taskType),
    parentTaskId: optionalField<number>(task, 'ParentTaskId', 'parentTaskId'),
    parentTaskTitle: optionalField<string>(task, 'ParentTaskTitle', 'parentTaskTitle'),
    acceptanceCriteria: optionalField<string>(task, 'AcceptanceCriteria', 'acceptanceCriteria'),
    originalEstimateMinutes: optionalField<number>(task, 'OriginalEstimateMinutes', 'originalEstimateMinutes'),
    remainingEstimateMinutes: optionalField<number>(task, 'RemainingEstimateMinutes', 'remainingEstimateMinutes'),
    openBlockerCount: optionalField<number>(task, 'OpenBlockerCount', 'openBlockerCount') ?? undefined,
  };
  // Drop planning fields the payload did not carry: an own key holding undefined would still wipe the
  // known value in a `{ ...current, ...incoming }` merge (move responses, realtime updates).
  for (const key of PLANNING_FIELD_KEYS) {
    if (normalized[key] === undefined) delete normalized[key];
  }
  return normalized;
}

export const PLANNING_FIELD_KEYS = [
  'taskType',
  'parentTaskId',
  'parentTaskTitle',
  'acceptanceCriteria',
  'originalEstimateMinutes',
  'remainingEstimateMinutes',
  'openBlockerCount',
] as const satisfies ReadonlyArray<keyof TaskItem>;

/** The value of a field the payload carries (null included), or undefined when it carries neither spelling. */
function optionalField<T>(
  source: Record<string, unknown> | null | undefined,
  pascal: string,
  camel: string,
): T | null | undefined {
  if (source && pascal in source) return (source[pascal] ?? null) as T | null;
  if (source && camel in source) return (source[camel] ?? null) as T | null;
  return undefined;
}

export function normalizeSprint(raw: unknown): SprintItem {
  const sprint = raw as WireSprint;
  return {
    sprintRevision: sprint.SprintRevision ?? sprint.sprintRevision,
    id: (sprint.Id || sprint.id) as number,
    productId: (sprint.ProductId || sprint.productId) as number,
    name: sprint.Name || sprint.name || '',
    goal: sprint.Goal || sprint.goal || '',
    startDate: extractDateOnly(sprint.StartDate || sprint.startDate),
    endDate: extractDateOnly(sprint.EndDate || sprint.endDate),
    status: (sprint.Status || sprint.status || 'planned') as SprintStatus,
    isBacklog: Boolean(sprint.IsBacklog ?? sprint.isBacklog),
    capacityPoints: sprint.CapacityPoints ?? sprint.capacityPoints ?? null,
    targetStoryPoints:
      sprint.CapacityPoints ?? sprint.capacityPoints ?? sprint.TargetStoryPoints ?? sprint.targetStoryPoints ?? null,
    createdAt: extractDateOnly(sprint.CreatedAt || sprint.createdAt),
    reviewNotes: sprint.ReviewNotes ?? sprint.reviewNotes ?? null,
    retrospectiveNotes: sprint.RetrospectiveNotes ?? sprint.retrospectiveNotes ?? null,
  };
}

type PageRequest = { page?: number; pageSize?: number };
type PageCounters = { page: unknown; pageSize: unknown; totalCount: unknown; totalPages: unknown };

const numberOr = (value: number, fallback: number) => (Number.isNaN(value) ? fallback : value);

/** Page envelope around normalized items; counters the server left out are derived from the request and the items. */
export function toPaginatedResult<T>(items: T[], counters: PageCounters, request?: PageRequest): PaginatedResult<T> {
  const page = Number(counters.page ?? request?.page ?? 1);
  const pageSize = Number(counters.pageSize ?? request?.pageSize ?? items.length);
  const totalCount = Number(counters.totalCount ?? items.length);
  const totalPages = Number(counters.totalPages ?? (pageSize > 0 ? Math.max(1, Math.ceil(totalCount / pageSize)) : 1));
  return {
    items,
    page: numberOr(page, 1),
    pageSize: numberOr(pageSize, items.length),
    totalCount: numberOr(totalCount, items.length),
    totalPages: numberOr(totalPages, 1),
  };
}

const readPageCounters = (data: unknown): PageCounters => ({
  page: field(data, 'page', 'currentPage'),
  pageSize: field(data, 'pageSize'),
  totalCount: field(data, 'totalCount'),
  totalPages: field(data, 'totalPages'),
});

const emptyPage = (request?: PageRequest): PaginatedResult<never> => ({
  items: [],
  page: request?.page ?? 1,
  pageSize: request?.pageSize ?? 0,
  totalCount: 0,
  totalPages: 1,
});

/** The rows of a list response: a bare array, or an envelope with `items` or `data`. */
const listItems = (data: unknown): unknown[] => {
  if (Array.isArray(data)) return data;
  return Array.isArray(field(data, 'items')) ? list(data, 'items') : list(data, 'data');
};

export async function fetchTasksForProduct(productId: number, options?: { currentSprintOnly?: boolean }) {
  const response = await requestProductTasks(productId, options);
  if (!response.ok) {
    throw new Error('Tasks yüklenemedi');
  }

  return normalizeFullTaskList(await response.json());
}

export function normalizeFullTaskList(data: unknown): TaskItem[] {
  return listItems(data).map(task => normalizeTask(task));
}

export async function fetchBacklogTasksForProduct(productId: number) {
  const items = await fetchTasksForProduct(productId);
  return items.filter(isFullBacklogTask);
}

export function isFullBacklogTask(task: TaskItem): boolean {
  return task.sprintId == null && (!Array.isArray(task.sprintIds) || task.sprintIds.length === 0);
}

export async function fetchTasksBySprint(
  productId: number,
  sprintId: number,
  options?: PageRequest,
): Promise<PaginatedResult<TaskItem>> {
  const response = await requestSprintTasks(productId, sprintId, options);
  if (!response.ok) {
    throw new Error('Sprint taskları yüklenemedi');
  }

  return normalizeSprintTaskPage(await response.json(), options);
}

export function normalizeSprintTaskPage(data: unknown, options?: PageRequest): PaginatedResult<TaskItem> {
  return toPaginatedResult(normalizeFullTaskList(data), readPageCounters(data), options);
}

export async function fetchSprintsForProduct(
  productId: number,
  options?: PageRequest,
): Promise<PaginatedResult<SprintItem>> {
  try {
    const response = await requestProductSprints(productId, options);
    if (!response.ok) {
      if (response.status === 404) return emptyPage(options);
      throw new Error('Sprintler yüklenemedi');
    }

    const data = await response.json();
    return toPaginatedResult(listItems(data).map(normalizeSprint), readPageCounters(data), options);
  } catch (error: unknown) {
    if (errorMessage(error).includes('404')) return emptyPage(options);
    throw error;
  }
}
