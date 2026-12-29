import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import { ensureApiSuccess } from '@/lib/api/apiErrors';

export type DeliverySignal = 'overdue' | 'blocked' | 'atRisk' | 'needsReview' | 'dueSoon' | 'stale' | 'onTrack';
export type DeliveryItem = {
  workType: 'Task' | 'Ticket';
  id: number;
  title: string;
  assignee: string;
  assigneeAvatarUrl?: string | null;
  assigneeProfileImageUrl?: string | null;
  avatarUrl?: string | null;
  profileImageUrl?: string | null;
  department: string;
  priority: string;
  status: string;
  riskLevel: string;
  riskReason: string;
  riskReasonType: string;
  dueDate?: string;
  remainingMinutes?: number;
  slaPercentage?: number;
  isOverdue?: boolean;
  canonicalStatus?: string | null;
  assigneeUserId?: number | null;
  primarySignal?: DeliverySignal;
  signals?: DeliverySignal[];
  assessment?: 'known' | 'partial';
  lastActivityAt?: string | null;
  lastActivityType?: string | null;
  lastActivityUserId?: number | null;
  firstResponseDueAt?: string | null;
  firstResponseAt?: string | null;
  resolutionDueAt?: string | null;
  firstResponseBreached?: boolean | null;
  resolutionBreached?: boolean | null;
  slaBreachType?: string | null;
  slaState?: 'active' | 'notStarted' | 'unknown' | null;
  slaPaused?: boolean | null;
  slaRemainingMinutes?: number | null;
  openFollowupId?: number | null;
};
export type PagedItems = {
  items: DeliveryItem[];
  pageNumber: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
};
export type DeliveryMetric = { tasks: number; tickets: number; total: number };
export type DeliveryData = {
  health: string;
  summary: {
    overdueTasks: number;
    dueSoonTasks: number;
    slaAtRisk: number;
    slaBreached: number;
    unassignedCriticalWork: number;
  } & Record<
    'activeWork' | 'atRisk' | 'dueSoon' | 'overdue' | 'blocked' | 'delayed' | 'needsReview' | 'stale',
    DeliveryMetric
  >;
  attention: DeliveryItem[];
  tasks: PagedItems;
  tickets: PagedItems;
  items: PagedItems;
  departments: string[];
  capabilities: {
    authoritativeRisk: boolean;
    globalPagination: boolean;
    decisionTracking: boolean;
    followUps: boolean;
  };
  evaluatedAt: string;
};
export type DeliveryQuery = {
  dueWindowDays: number;
  page: number;
  pageSize: number;
  workType: string;
  signal: string;
  quickView: string;
  search?: string;
  priority?: string;
  risk?: string;
  status?: string;
  departmentId?: number;
};

export async function fetchDeliveryControl(
  productId: number,
  query: DeliveryQuery,
  signal?: AbortSignal,
): Promise<DeliveryData> {
  const response = await authFetch(API_URLS.deliveryControl(productId, query), { signal, cache: 'no-store' });
  await ensureApiSuccess(response, 'delivery.manage');
  return response.json();
}

export type DeliveryFollowup = {
  id: number;
  productId: number;
  workType: 'Task' | 'Ticket';
  workId: number;
  requestedByUserId: number;
  requestedToUserId: number;
  requestedAt: string;
  lastReminderAt: string | null;
  respondedAt: string | null;
  responseReferenceId: number | null;
  responseText: string | null;
  status: 'awaitingResponse' | 'answered' | 'cancelled';
  cancellationReason: string | null;
};
export class FollowupApiError extends Error {
  constructor(
    public status: number,
    public code: string,
  ) {
    super(code);
  }
}
const followupUrl = (productId: number) => `${API_URLS.deliveryControl(productId, {})}/follow-ups`;
export async function fetchFollowups(
  productId: number,
  type: string,
  workId: number,
  signal?: AbortSignal,
): Promise<DeliveryFollowup[]> {
  const response = await authFetch(
    `${followupUrl(productId)}?${new URLSearchParams({ workType: type, workId: String(workId) })}`,
    { signal, cache: 'no-store' },
  );
  if (!response.ok)
    throw new FollowupApiError(response.status, (await response.json().catch(() => ({}))).code || 'followup_failed');
  return response.json();
}
export async function mutateFollowup(
  productId: number,
  action: 'request' | 'remind' | 'answer' | 'cancel',
  payload: { operationId: string; workType?: string; workId?: number; text?: string },
  id?: number,
): Promise<DeliveryFollowup> {
  const response = await authFetch(`${followupUrl(productId)}${action === 'request' ? '' : `/${id}/${action}`}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok)
    throw new FollowupApiError(response.status, (await response.json().catch(() => ({}))).code || 'followup_failed');
  return response.json();
}
