import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import { list } from '@/lib/api/payload';
import type { GitLabIntegrationConfig } from '../types';
import { normalizeGitLabConfigs } from '../utils/git/gitLabConfig';
import { readTaskApiJson, TaskApiError } from './apiResult';
import { jsonRequest } from './jsonRequest';

export type CreateTaskBranchPayload = {
  expectedRevision?: string;
  taskId: number;
  productId?: number;
  branchName?: string | null;
  gitLabConfigId?: number | null;
  gitLabProjectId?: string | null;
};

export type CreateTaskBranchResponse = {
  revision?: string;
  operationId?: string;
  operationState?: string;
  remoteOutcomeKnown?: boolean;
  task?: unknown;
  taskId?: number;
  TaskId?: number;
  branchName?: string | null;
  BranchName?: string | null;
  branchStartSha?: string | null;
  BranchStartSha?: string | null;
  remoteBranchCreated?: boolean;
  RemoteBranchCreated?: boolean;
  message?: string;
  Message?: string;
};

/** GitLab integrations configured for the product; 204 means none. */
export async function fetchProductGitLabConfigs(
  productId: number,
  signal?: AbortSignal,
): Promise<GitLabIntegrationConfig[]> {
  const response = await authFetch(API_URLS.productGitLabConfig(productId), { signal });
  if (response.status === 204) return [];
  if (!response.ok)
    throw new TaskApiError(response.status, 'GitLab configs could not be loaded', { operation: 'task.read' });
  return normalizeGitLabConfigs(await response.json().catch(() => null), productId);
}

export async function getTaskGitCommits(taskId: number): Promise<unknown[]> {
  const response = await authFetch(API_URLS.taskGitCommits(taskId));

  if (response.status === 404) {
    return [];
  }

  const data = await readTaskApiJson<unknown>(response, 'Task commitleri yüklenemedi');
  return Array.isArray(data) ? data : list(data, 'items');
}

export async function createTaskBranch(payload: CreateTaskBranchPayload): Promise<CreateTaskBranchResponse> {
  const response = await authFetch(API_URLS.taskBranch(), jsonRequest('POST', payload));

  const result = await readTaskApiJson<CreateTaskBranchResponse>(response, 'Branch oluşturulamadı');
  if (result.operationState && result.operationState !== 'Completed') {
    throw new TaskApiError(response.status, '', { body: { code: 'branch_outcome_unknown' }, operation: 'task.update' });
  }
  return result;
}
