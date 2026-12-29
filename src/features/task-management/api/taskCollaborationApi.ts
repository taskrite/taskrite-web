import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import type { TaskHistoryEntry, TaskNote } from '../types';
import { normalizeTaskHistoryEntries } from '../utils/realtime/taskManagementStateUtils';
import { ensureTaskApiSuccess, readTaskApiJson } from './apiResult';
import { jsonRequest } from './jsonRequest';

export type CreateTaskCommentPayload = {
  author: string;
  text: string;
};

export type CreateTaskCommentResponse = {
  id?: number;
  Id?: number;
  avatarUrl?: string | null;
  AvatarUrl?: string | null;
  profileImageUrl?: string | null;
  ProfileImageUrl?: string | null;
  comment?: unknown;
  data?: unknown;
  item?: unknown;
};

export async function createTaskComment(
  taskId: number,
  payload: CreateTaskCommentPayload,
): Promise<CreateTaskCommentResponse> {
  const response = await authFetch(API_URLS.taskComments(taskId), jsonRequest('POST', payload));

  return readTaskApiJson<CreateTaskCommentResponse>(response, 'Yorum eklenemedi');
}

export async function deleteTaskComment(taskId: number, commentId: number): Promise<void> {
  const response = await authFetch(API_URLS.taskComment(taskId, commentId), {
    method: 'DELETE',
  });

  await ensureTaskApiSuccess(response, 'Yorum silinemedi');
}

export type AddTaskAttachmentPayload = {
  name: string;
  url: string;
  size?: string;
};

export type AddTaskAttachmentResponse = {
  id?: number;
  Id?: number;
};

export async function addTaskAttachment(
  taskId: number,
  payload: AddTaskAttachmentPayload,
): Promise<AddTaskAttachmentResponse> {
  const response = await authFetch(API_URLS.taskAttachments(taskId), jsonRequest('POST', payload));

  return readTaskApiJson<AddTaskAttachmentResponse>(response, 'Task dosyasi eklenemedi');
}

export async function deleteTaskAttachment(taskId: number, attachmentId: number): Promise<void> {
  const response = await authFetch(API_URLS.taskAttachment(taskId, attachmentId), {
    method: 'DELETE',
  });

  await ensureTaskApiSuccess(response, 'Task dosyasi silinemedi');
}

export type SaveTaskNotePayload = {
  note: string;
};

type RawTaskNoteResponse = {
  id?: number | null;
  Id?: number | null;
  taskId?: number;
  TaskId?: number;
  note?: string | null;
  Note?: string | null;
  createdAt?: string | null;
  CreatedAt?: string | null;
  updatedAt?: string | null;
  UpdatedAt?: string | null;
};

function normalizeTaskNote(data: RawTaskNoteResponse, fallbackTaskId: number): TaskNote {
  return {
    id: data.id ?? data.Id ?? undefined,
    taskId: data.taskId ?? data.TaskId ?? fallbackTaskId,
    note: data.note ?? data.Note ?? '',
    createdAt: data.createdAt ?? data.CreatedAt ?? null,
    updatedAt: data.updatedAt ?? data.UpdatedAt ?? null,
  };
}

export async function getTaskNote(taskId: number): Promise<TaskNote> {
  const response = await authFetch(API_URLS.taskNote(taskId));
  const data = await readTaskApiJson<RawTaskNoteResponse>(response, 'Task note could not be loaded');
  return normalizeTaskNote(data, taskId);
}

export async function saveTaskNote(taskId: number, payload: SaveTaskNotePayload): Promise<TaskNote> {
  const response = await authFetch(API_URLS.taskNote(taskId), jsonRequest('PUT', payload));

  const data = await readTaskApiJson<RawTaskNoteResponse>(response, 'Task note could not be saved');
  return normalizeTaskNote(data, taskId);
}

export async function getTaskHistory(taskId: number): Promise<TaskHistoryEntry[]> {
  const response = await authFetch(`${API_URLS.task(taskId)}/history`);
  const data = await readTaskApiJson<unknown>(response, 'Task history yüklenemedi');
  return normalizeTaskHistoryEntries(data);
}
