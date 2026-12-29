import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import type { DepartmentCategory, DepartmentMemberRole } from '../types';

const jsonRequest = (method: 'POST' | 'PUT', body: unknown, headers?: Record<string, string>) => ({
  method,
  headers: { 'Content-Type': 'application/json', ...headers },
  body: JSON.stringify(body),
});

export type NewDepartmentCategory = Pick<DepartmentCategory, 'name' | 'description' | 'dashboardTemplateKey'> & {
  code?: string;
};

export type DepartmentPayload = {
  name: string;
  categoryId: number;
  categoryCode: string;
  categoryName: string;
  dashboardTemplateKey: string | null;
  description: string;
  sortOrder: number;
  productId: number;
};

export const fetchDepartmentsResponse = (productId: number) => authFetch(API_URLS.productDepartments(productId));

export const fetchDepartmentResponse = (productId: number, departmentId: number) =>
  authFetch(API_URLS.productDepartment(productId, departmentId));

export const createDepartmentResponse = (productId: number, payload: DepartmentPayload) =>
  authFetch(API_URLS.productDepartments(productId), jsonRequest('POST', payload));

export const updateDepartmentResponse = (productId: number, departmentId: number, payload: DepartmentPayload) =>
  authFetch(API_URLS.productDepartment(productId, departmentId), jsonRequest('PUT', payload));

export const deleteDepartmentResponse = (productId: number, departmentId: number) =>
  authFetch(API_URLS.productDepartment(productId, departmentId), { method: 'DELETE' });

export const fetchDepartmentCategoriesResponse = (productId: number) =>
  authFetch(API_URLS.productDepartmentCategories(productId));

export const createDepartmentCategoryResponse = (productId: number, category: NewDepartmentCategory) =>
  authFetch(API_URLS.productDepartmentCategories(productId), jsonRequest('POST', category));

export const fetchProductUsersResponse = (productId: number) => authFetch(API_URLS.productUsers(productId));

export const fetchDepartmentMembersResponse = (productId: number, departmentId: number) =>
  authFetch(API_URLS.productDepartmentUsers(productId, departmentId));

/** The correlation id groups the members added by one action in the audit log. */
export const addDepartmentMemberResponse = (
  productId: number,
  departmentId: number,
  userId: number,
  correlationId: string,
) =>
  authFetch(
    API_URLS.productDepartmentUsers(productId, departmentId),
    jsonRequest('POST', { userId, role: 'member' }, { 'X-Correlation-ID': correlationId }),
  );

export const removeDepartmentMemberResponse = (productId: number, departmentId: number, userId: number) =>
  authFetch(API_URLS.productDepartmentUser(productId, departmentId, userId), { method: 'DELETE' });

export const updateDepartmentMemberRoleResponse = (
  productId: number,
  departmentId: number,
  userId: number,
  role: DepartmentMemberRole,
) => authFetch(API_URLS.productDepartmentUserRole(productId, departmentId, userId), jsonRequest('PUT', { role }));
