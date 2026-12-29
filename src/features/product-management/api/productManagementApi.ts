import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import type { ProductAuditLogQuery } from '../types';

export async function fetchProductsResponse(options?: {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
  accountId?: number;
}) {
  const params = new URLSearchParams();
  if (options?.accountId !== undefined) params.set('accountId', String(options.accountId));
  if (options?.page) params.set('page', String(options.page));
  if (options?.pageSize) params.set('pageSize', String(options.pageSize));
  if (options?.search?.trim()) params.set('search', options.search.trim());
  if (options?.status && options.status !== 'all') params.set('status', options.status);
  const query = params.toString();
  return authFetch(query ? `${API_URLS.products}?${query}` : API_URLS.products);
}

export async function fetchProductTeamResponse(productId: number) {
  return authFetch(API_URLS.productTeam(productId));
}

export async function fetchProductInvitationsResponse(productId: number) {
  return authFetch(API_URLS.productInvitations(productId));
}

export async function fetchMyInvitationsResponse() {
  return authFetch(API_URLS.invitationMyInvitations);
}

export async function fetchProductGitLabConfigResponse(productId: number) {
  return authFetch(API_URLS.productGitLabConfig(productId));
}

export async function fetchProductAuditLogsResponse(productId: number, query: ProductAuditLogQuery) {
  return authFetch(API_URLS.productAuditLogs(productId, query));
}

export async function fetchProductAuditLogDetailResponse(productId: number, auditLogId: number) {
  return authFetch(API_URLS.productAuditLogDetail(productId, auditLogId));
}

export async function fetchDepartmentAuditLogsResponse(
  productId: number,
  departmentId: number,
  query: ProductAuditLogQuery,
) {
  return authFetch(API_URLS.departmentAuditLogs(productId, departmentId, query));
}

export async function fetchDepartmentAuditLogDetailResponse(
  productId: number,
  departmentId: number,
  auditLogId: number,
) {
  return authFetch(API_URLS.departmentAuditLogDetail(productId, departmentId, auditLogId));
}

export async function createProductResponse(payload: unknown) {
  return authFetch(API_URLS.productCreate, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function updateProductResponse(productId: number, payload: unknown) {
  return authFetch(API_URLS.productUpdate(productId), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function createInvitationResponse(payload: unknown) {
  return authFetch(API_URLS.invitationCreate, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function cancelInvitationResponse(invitationId: number) {
  return authFetch(API_URLS.invitationCancel(invitationId), { method: 'DELETE' });
}

export async function removeProductTeamMemberResponse(productId: number, userId: number) {
  return authFetch(API_URLS.productRemoveTeamMember(productId, userId), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
  });
}

export async function updateProductTeamMemberRoleResponse(productId: number, userId: number, roleName: string) {
  return authFetch(API_URLS.productUserManagementUpdate, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ productId, userId, roleName }),
  });
}

function productUserPermissionsUrl(productId: number, userId: number) {
  return `${API_URLS.productUserManagementUpdate}/${productId}/users/${userId}/permissions`;
}

export async function fetchProductTeamMemberPermissionsResponse(
  productId: number,
  userId: number,
  signal?: AbortSignal,
) {
  return authFetch(productUserPermissionsUrl(productId, userId), signal ? { signal } : undefined);
}

export async function updateProductTeamMemberPermissionsResponse(
  productId: number,
  userId: number,
  payload: {
    canDeleteTasks: boolean;
    canManageSprints: boolean;
    canEditOtherTasks: boolean;
    canAccessDeliveryControl: boolean;
    canAssignSupportTickets: boolean;
  },
) {
  return authFetch(productUserPermissionsUrl(productId, userId), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function fetchProductTeamMemberGitLabPermissionsResponse(
  productId: number,
  userId: number,
  configId?: number | null,
  signal?: AbortSignal,
) {
  return authFetch(API_URLS.productUserGitLabPermissions(productId, userId, configId), signal ? { signal } : undefined);
}

export async function updateProductTeamMemberGitLabPermissionsResponse(
  productId: number,
  userId: number,
  configId: number | null | undefined,
  payload: { permissions: Array<{ permission: string; state: string }> },
) {
  return authFetch(API_URLS.productUserGitLabPermissions(productId, userId, configId), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function saveProductGitLabConfigResponse(productId: number, payload: unknown) {
  return authFetch(API_URLS.productGitLabConfig(productId), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function deleteProductGitLabConfigResponse(productId: number, configId: number) {
  if (!Number.isInteger(configId) || configId <= 0) throw new Error('Invalid GitLab configuration ID');
  return authFetch(`${API_URLS.productGitLabConfig(productId)}/${configId}`, {
    method: 'DELETE',
  });
}

export async function acceptInvitationResponse(invitationId: number) {
  return authFetch(API_URLS.invitationAccept(invitationId), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
  });
}

export async function rejectInvitationResponse(invitationId: number) {
  return authFetch(API_URLS.invitationReject(invitationId), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
  });
}
