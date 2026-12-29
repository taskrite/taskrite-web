import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import { ApiError } from '@/lib/api/apiErrors';
import type {
  GitLabBranch,
  GitLabConfig,
  GitLabDiscussion,
  GitLabJobTrace,
  GitLabPipelineItem,
  GitLabPipelineJob,
  MergeRequestItem,
} from '../types';

/** Shares one in-flight response per channel; provided by `useWorkspaceRead`. */
export type CoalescedRead = (url: string, channel: string) => Promise<Response>;

type MergeRequestRef = Pick<MergeRequestItem, 'configId' | 'iid'>;
type PipelineRef = Pick<GitLabPipelineItem, 'configId' | 'id'>;
type JobRef = Pick<GitLabPipelineJob, 'configId' | 'id'>;

export const PIPELINES_PAGE_SIZE = 25;
const JSON_HEADERS = { 'Content-Type': 'application/json' };

/** The backend answers 502 when GitLab itself refused; the GitLab status explains the failure better. */
function upstreamError(status: number, body: { upstreamStatus?: unknown } | null) {
  return new ApiError(status === 502 && typeof body?.upstreamStatus === 'number' ? body.upstreamStatus : status);
}

export function assertOk(response: Response) {
  if (!response.ok) throw new ApiError(response.status);
}

function itemsOf<T>(body: { items?: unknown } | null): T[] {
  return Array.isArray(body?.items) ? body.items : [];
}

// ---- Reads -----------------------------------------------------------------------------------------------

/** Active repository connections; 204 means GitLab was never connected to the product. */
export async function fetchConfigs(read: CoalescedRead, productId: number): Promise<GitLabConfig[]> {
  const response = await read(API_URLS.productGitLabConfig(productId), 'configs');
  if (response.status === 204) return [];
  assertOk(response);
  const body = await response.json().catch(() => null);
  return Array.isArray(body?.configs) ? body.configs : [];
}

export async function fetchMergeRequests(read: CoalescedRead, productId: number): Promise<MergeRequestItem[]> {
  const response = await read(API_URLS.productGitLabMergeRequests(productId, 'all'), 'merge-requests');
  assertOk(response);
  return itemsOf(await response.json().catch(() => null));
}

export async function fetchBranches(read: CoalescedRead, productId: number, configId: number): Promise<GitLabBranch[]> {
  const response = await read(API_URLS.productGitLabBranches(productId, configId), 'branches');
  const body = await response.json().catch(() => null);
  if (!response.ok) throw upstreamError(response.status, body);
  const isValid =
    Array.isArray(body?.items) &&
    body.items.every((branch: GitLabBranch | null) => typeof branch?.name === 'string' && branch.name.trim());
  // An unusable payload must not look like a repository without branches.
  if (!isValid) throw new Error('Unexpected branch list payload');
  return body.items;
}

/** Fresh copy of a merge request, read right before an action so that the action never relies on stale state. */
export async function fetchMergeRequestForAction(
  read: CoalescedRead,
  productId: number,
  { configId, iid }: MergeRequestRef,
): Promise<MergeRequestItem> {
  const response = await read(API_URLS.productGitLabMergeRequestDetail(productId, configId, iid), 'mr-action-check');
  assertOk(response);
  return response.json();
}

export async function fetchMergeRequestDetail(
  productId: number,
  { configId, iid }: MergeRequestRef,
  signal: AbortSignal,
): Promise<MergeRequestItem | null> {
  const response = await authFetch(API_URLS.productGitLabMergeRequestDetail(productId, configId, iid), { signal });
  assertOk(response);
  return response.json().catch(() => null);
}

export async function fetchDiscussions(
  productId: number,
  { configId, iid }: MergeRequestRef,
  signal: AbortSignal,
): Promise<GitLabDiscussion[]> {
  const response = await authFetch(API_URLS.productGitLabMergeRequestDiscussions(productId, configId, iid), {
    signal,
  });
  assertOk(response);
  return itemsOf(await response.json().catch(() => null));
}

export async function fetchPipelines(
  productId: number,
  query: { configId?: number; status?: string; page: number },
  signal: AbortSignal,
): Promise<GitLabPipelineItem[]> {
  const url = API_URLS.productGitLabPipelines(productId, {
    configId: query.configId,
    status: query.status,
    page: query.page,
    pageSize: PIPELINES_PAGE_SIZE,
  });
  const response = await authFetch(url, { signal });
  assertOk(response);
  return itemsOf(await response.json().catch(() => null));
}

export async function fetchPipelineJobs(
  productId: number,
  { configId, id }: PipelineRef,
  signal: AbortSignal,
): Promise<GitLabPipelineJob[]> {
  const response = await authFetch(API_URLS.productGitLabPipelineJobs(productId, configId, id), { signal });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw upstreamError(response.status, body);
  return itemsOf(body);
}

export async function fetchJobTrace(
  productId: number,
  { configId, id }: JobRef,
  signal: AbortSignal,
): Promise<GitLabJobTrace | null> {
  const response = await authFetch(API_URLS.productGitLabJobTrace(productId, configId, id), { signal });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw upstreamError(response.status, body);
  return body;
}

// ---- Commands --------------------------------------------------------------------------------------------
// These return the raw response: callers first check that the screen still owns the action, then its status.

export type MergeRequestAction = 'approve' | 'reject' | 'merge';
export type JobAction = 'retry' | 'play';

export type NewMergeRequest = {
  configId: number;
  sourceBranch: string;
  targetBranch: string;
  title: string;
  description: string;
  removeSourceBranch: boolean;
};

const MERGE_REQUEST_ACTION_URLS = {
  approve: API_URLS.productGitLabApproveMergeRequest,
  reject: API_URLS.productGitLabRejectMergeRequest,
  merge: API_URLS.productGitLabMergeMergeRequest,
} satisfies Record<MergeRequestAction, (productId: number, configId: number, iid: number) => string>;

const JOB_ACTION_URLS = {
  retry: API_URLS.productGitLabRetryJob,
  play: API_URLS.productGitLabPlayJob,
} satisfies Record<JobAction, (productId: number, configId: number, jobId: number) => string>;

export function postMergeRequest(productId: number, mergeRequest: NewMergeRequest) {
  return authFetch(API_URLS.productGitLabCreateMergeRequest(productId), {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify(mergeRequest),
  });
}

export function postMergeRequestAction(
  productId: number,
  { configId, iid }: MergeRequestRef,
  action: MergeRequestAction,
) {
  return authFetch(MERGE_REQUEST_ACTION_URLS[action](productId, configId, iid), {
    method: 'POST',
    headers: JSON_HEADERS,
  });
}

export function postDiscussion(productId: number, { configId, iid }: MergeRequestRef, body: string) {
  return authFetch(API_URLS.productGitLabMergeRequestDiscussions(productId, configId, iid), {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ body }),
  });
}

export function postDiscussionNote(
  productId: number,
  { configId, iid }: MergeRequestRef,
  discussionId: string,
  body: string,
) {
  return authFetch(API_URLS.productGitLabDiscussionNotes(productId, configId, iid, discussionId), {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ body }),
  });
}

export function putDiscussionResolved(
  productId: number,
  { configId, iid }: MergeRequestRef,
  note: { discussionId: string; noteId: number },
  resolved: boolean,
) {
  return authFetch(API_URLS.productGitLabDiscussionResolve(productId, configId, iid, note.discussionId, note.noteId), {
    method: 'PUT',
    headers: JSON_HEADERS,
    body: JSON.stringify({ resolved }),
  });
}

export function postJobAction(productId: number, { configId, id }: JobRef, action: JobAction) {
  return authFetch(JOB_ACTION_URLS[action](productId, configId, id), { method: 'POST' });
}

export function postPipelineCancel(productId: number, { configId, id }: PipelineRef) {
  return authFetch(API_URLS.productGitLabCancelPipeline(productId, configId, id), { method: 'POST' });
}
