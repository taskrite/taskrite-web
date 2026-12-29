import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import { ensureApiSuccess } from '@/lib/api/apiErrors';
import { field } from '@/lib/api/payload';
import { getSessionScopeVersion } from '@/lib/auth/sessionScope';
import type {
  DashboardContext,
  DashboardData,
  DashboardDepartment,
  DashboardLayout,
  DashboardPeriod,
  DashboardWidgetPreference,
} from '../types';
import {
  getLayoutVersion,
  layoutToPreferences,
  normalizeDashboardContext,
  normalizeDashboardDepartment,
  preferencesToLayout,
} from './dashboardPayload';

export type DashboardQuery = { departmentId?: number | null; period?: DashboardPeriod; scopeKey?: string };

/** Requests under way: callers that ask for the same scope at the same time share one request. */
const dashboardRequestCache = new Map<string, Promise<DashboardData>>();

export function invalidateDashboardDataCache(productId: number) {
  for (const key of Array.from(dashboardRequestCache.keys())) {
    if (key.startsWith(`${productId}:`)) dashboardRequestCache.delete(key);
  }
}

export async function fetchDashboardDataByProduct(
  productId: number,
  query: DashboardQuery = {},
): Promise<DashboardData> {
  const key = `${productId}:${query.departmentId ?? 'all'}:${query.period ?? 'week'}:${getSessionScopeVersion()}:${query.scopeKey ?? ''}`;
  const existingRequest = dashboardRequestCache.get(key);
  if (existingRequest) return existingRequest;

  const request = requestDashboardData(productId, query);
  dashboardRequestCache.set(key, request);

  try {
    return await request;
  } finally {
    if (dashboardRequestCache.get(key) === request) dashboardRequestCache.delete(key);
  }
}

async function requestDashboardData(productId: number, { departmentId, period }: DashboardQuery) {
  const url = new URL(API_URLS.dashboard);
  url.searchParams.set('productId', String(productId));
  if (departmentId) url.searchParams.set('departmentId', String(departmentId));
  if (period) url.searchParams.set('period', period);
  const response = await authFetch(url.toString());
  await ensureApiSuccess(response, 'report.read');
  return response.json() as Promise<DashboardData>;
}

export async function fetchCurrentDashboardContext(
  productId: number,
  departmentId?: number | null,
): Promise<DashboardContext> {
  const response = await authFetch(
    API_URLS.dashboardContext(productId) + (departmentId ? `&departmentId=${departmentId}` : ''),
  );
  if (response.ok) return normalizeDashboardContext(await response.json().catch(() => ({})), productId);
  if (response.status !== 404) {
    throw Object.assign(new Error('Dashboard context could not be loaded'), { status: response.status });
  }
  // A server without the context endpoint: show the user's department without any permission.
  const activeDepartment = (await fetchUserDepartment(productId)) ?? {
    id: null,
    productId,
    name: 'General',
    code: 'GENERAL',
    description: 'Safe default workspace',
    isActive: true,
    isPrimary: true,
    userCount: 0,
  };
  return {
    activeDepartment,
    departments: [activeDepartment],
    permissions: [],
    canCustomize: false,
    eligibleWidgets: [],
  };
}

async function fetchUserDepartment(productId: number): Promise<DashboardDepartment | null> {
  const response = await authFetch(API_URLS.supportTicketUserDepartment(productId)).catch(() => null);
  if (!response?.ok) return null;
  const data = await response.json().catch(() => ({}));
  if (!data?.found) return null;
  return normalizeDashboardDepartment(
    {
      id: field(data, 'departmentId', 'DepartmentId'),
      name: field(data, 'department', 'Department'),
      code: field(data, 'departmentCode', 'DepartmentCode'),
      isPrimary: true,
    },
    productId,
  );
}

export async function saveDashboardWidgetPreferences(
  productId: number,
  departmentCode: string,
  preferences: DashboardWidgetPreference[],
  version: number,
  departmentId?: number | null,
  rowHeight: 48 | 64 = 64,
): Promise<{ preferences: DashboardWidgetPreference[]; version: number; rowHeight: 48 | 64 }> {
  const response = await authFetch(API_URLS.dashboardPreferences(productId), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      departmentCategoryCode: departmentCode,
      ...(departmentId ? { departmentId } : {}),
      layout: preferencesToLayout(preferences, version, rowHeight),
    }),
  });
  const layout = (await response.json().catch(() => null)) as DashboardLayout | null;
  const savedVersion = getLayoutVersion(layout);
  if (!response.ok || !layout || !savedVersion) {
    const message =
      response.status === 409
        ? 'Dashboard layout was changed elsewhere. Cancel your draft and refresh before editing again.'
        : 'Dashboard preferences could not be saved';
    throw Object.assign(new Error(message), { status: response.status });
  }
  return {
    preferences: layoutToPreferences(layout),
    version: savedVersion,
    rowHeight: field(layout, 'rowHeight', 'RowHeight') === 48 ? 48 : 64,
  };
}
